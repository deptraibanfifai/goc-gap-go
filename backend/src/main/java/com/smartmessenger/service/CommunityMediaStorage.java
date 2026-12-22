package com.smartmessenger.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import java.io.IOException;
import java.nio.file.*;
import java.util.Arrays;
import java.util.UUID;

@Service
public class CommunityMediaStorage {
    private final Path folder;

    public CommunityMediaStorage(@Value("${app.upload-dir:uploads}") String uploadDir) {
        folder = Path.of(uploadDir).toAbsolutePath().normalize().resolve("community");
    }

    public String store(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty() || file.getSize() > 20L * 1024 * 1024)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh hoặc video phải nhỏ hơn 20 MB");
        byte[] signature;
        try (var input = file.getInputStream()) { signature = input.readNBytes(30); }
        String extension = extension(signature);
        if (extension == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ hỗ trợ PNG, JPG, WebP, MP4 hoặc WebM");
        if (extension.equals("png") || extension.equals("jpg")) {
            try (var raw = file.getInputStream(); var input = ImageIO.createImageInputStream(raw)) {
                if (input == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh không hợp lệ");
                var readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh không hợp lệ");
                var reader = readers.next();
                try {
                    reader.setInput(input);
                    if ((long) reader.getWidth(0) * reader.getHeight(0) > 20_000_000)
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh quá lớn");
                } finally { reader.dispose(); }
            }
        } else if (extension.equals("webp")) {
            long[] dimensions = webpDimensions(signature, file.getSize());
            if (dimensions == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh WebP không hợp lệ");
            if (dimensions[0] * dimensions[1] > 20_000_000)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ảnh quá lớn");
        }
        Files.createDirectories(folder);
        String id = UUID.randomUUID() + "." + extension;
        Path destination = folder.resolve(id);
        try (var input = file.getInputStream()) { Files.copy(input, destination); }
        catch (IOException e) { Files.deleteIfExists(destination); throw e; }
        return "/api/community/media/" + id;
    }

    public ResponseEntity<Resource> read(String id) throws IOException {
        Path path = path(id);
        if (!Files.isRegularFile(path)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String mime = switch (id.substring(id.lastIndexOf('.') + 1)) {
            case "png" -> "image/png"; case "jpg" -> "image/jpeg"; case "webp" -> "image/webp";
            case "mp4" -> "video/mp4";
            default -> "video/webm";
        };
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(mime))
                .header("X-Content-Type-Options", "nosniff")
                .body(new UrlResource(path.toUri()));
    }

    public void delete(String url) {
        if (url == null || !url.startsWith("/api/community/media/")) return;
        try { Files.deleteIfExists(path(url.substring("/api/community/media/".length()))); }
        catch (IOException ignored) { /* Cleanup can be retried; post remains deleted. */ }
    }

    private Path path(String id) {
        if (!id.matches("[0-9a-f-]{36}\\.(png|jpg|webp|mp4|webm)"))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return folder.resolve(id);
    }

    private String extension(byte[] b) {
        if (b.length >= 8 && Arrays.equals(Arrays.copyOf(b, 8), new byte[]{(byte)137, 80, 78, 71, 13, 10, 26, 10})) return "png";
        if (b.length >= 3 && (b[0] & 255) == 255 && (b[1] & 255) == 216 && (b[2] & 255) == 255) return "jpg";
        if (b.length >= 16 && ascii(b, 0, "RIFF") && ascii(b, 8, "WEBP")) return "webp";
        if (b.length >= 8 && ascii(b, 4, "ftyp")) return "mp4";
        if (b.length >= 4 && (b[0] & 255) == 0x1a && (b[1] & 255) == 0x45 && (b[2] & 255) == 0xdf && (b[3] & 255) == 0xa3) return "webm";
        return null;
    }

    private long[] webpDimensions(byte[] b, long fileSize) {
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

    private long littleEndian32(byte[] b, int offset) {
        return (b[offset] & 255L) | ((b[offset + 1] & 255L) << 8)
                | ((b[offset + 2] & 255L) << 16) | ((b[offset + 3] & 255L) << 24);
    }

    private long littleEndian24(byte[] b, int offset) {
        return (b[offset] & 255L) | ((b[offset + 1] & 255L) << 8) | ((b[offset + 2] & 255L) << 16);
    }

    private boolean ascii(byte[] b, int at, String text) {
        for (int i = 0; i < text.length(); i++) if (b[at + i] != (byte) text.charAt(i)) return false;
        return true;
    }
}
