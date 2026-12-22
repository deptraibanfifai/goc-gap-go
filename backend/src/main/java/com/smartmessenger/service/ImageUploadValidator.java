package com.smartmessenger.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.IIOException;
import javax.imageio.ImageIO;
import java.io.IOException;
import java.util.Arrays;

public final class ImageUploadValidator {
    private ImageUploadValidator() {}

    public static String validate(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) throw invalidImage();
        byte[] header;
        try (var input = file.getInputStream()) { header = input.readNBytes(30); }
        String extension = extension(header);
        if (extension == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ hỗ trợ ảnh PNG, JPG hoặc WebP");
        long[] dimensions = extension.equals("webp") ? webpDimensions(header, file.getSize()) : imageDimensions(file);
        if (dimensions == null) throw invalidImage();
        if (dimensions[0] * dimensions[1] > 20_000_000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh quá lớn");
        return extension;
    }

    private static long[] imageDimensions(MultipartFile file) throws IOException {
        try {
            try (var raw = file.getInputStream(); var input = ImageIO.createImageInputStream(raw)) {
                if (input == null) throw invalidImage();
                var readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) throw invalidImage();
                var reader = readers.next();
                try {
                    reader.setInput(input);
                    return new long[]{reader.getWidth(0), reader.getHeight(0)};
                } finally { reader.dispose(); }
            }
        } catch (IIOException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh không hợp lệ", error);
        }
    }

    private static long[] webpDimensions(byte[] b, long fileSize) {
        if (b.length < 20 || !ascii(b, 0, "RIFF") || !ascii(b, 8, "WEBP")) return null;
        long riffSize = littleEndian32(b, 4);
        long chunkSize = littleEndian32(b, 16);
        if (riffSize < 12 || riffSize + 8 > fileSize || chunkSize > riffSize - 12 || chunkSize + 20 > fileSize)
            return null;

        long width;
        long height;
        if (ascii(b, 12, "VP8X")) {
            if (chunkSize < 10 || b.length < 30 || b[21] != 0 || b[22] != 0 || b[23] != 0) return null;
            width = littleEndian24(b, 24) + 1;
            height = littleEndian24(b, 27) + 1;
        } else if (ascii(b, 12, "VP8L")) {
            if (chunkSize < 5 || b.length < 25 || b[20] != 0x2f) return null;
            width = 1L + (b[21] & 255) + ((b[22] & 0x3f) << 8);
            height = 1L + ((b[22] & 0xc0) >>> 6) + ((b[23] & 255) << 2) + ((b[24] & 0x0f) << 10);
        } else if (ascii(b, 12, "VP8 ")) {
            if (chunkSize < 10 || b.length < 30 || (b[23] & 255) != 0x9d || b[24] != 1 || b[25] != 0x2a)
                return null;
            width = (b[26] & 255) | ((b[27] & 0x3f) << 8);
            height = (b[28] & 255) | ((b[29] & 0x3f) << 8);
        } else {
            return null;
        }
        return width > 0 && height > 0 ? new long[]{width, height} : null;
    }

    private static String extension(byte[] b) {
        if (b.length >= 8 && Arrays.equals(Arrays.copyOf(b, 8), new byte[]{(byte)137, 80, 78, 71, 13, 10, 26, 10})) return "png";
        if (b.length >= 3 && (b[0] & 255) == 255 && (b[1] & 255) == 216 && (b[2] & 255) == 255) return "jpg";
        if (b.length >= 16 && ascii(b, 0, "RIFF") && ascii(b, 8, "WEBP")) return "webp";
        return null;
    }

    private static long littleEndian32(byte[] b, int offset) {
        return (b[offset] & 255L) | ((b[offset + 1] & 255L) << 8)
                | ((b[offset + 2] & 255L) << 16) | ((b[offset + 3] & 255L) << 24);
    }

    private static long littleEndian24(byte[] b, int offset) {
        return (b[offset] & 255L) | ((b[offset + 1] & 255L) << 8) | ((b[offset + 2] & 255L) << 16);
    }

    private static boolean ascii(byte[] b, int at, String text) {
        for (int i = 0; i < text.length(); i++) if (b[at + i] != (byte) text.charAt(i)) return false;
        return true;
    }

    private static ResponseStatusException invalidImage() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh không hợp lệ");
    }
}
