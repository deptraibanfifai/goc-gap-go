package com.smartmessenger.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

public final class VoiceUploadValidator {
    private VoiceUploadValidator() {}

    public static String extension(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty() || file.getSize() > 8L * 1024 * 1024 || file.getContentType() == null)
            throw invalid();
        String mime = file.getContentType().split(";")[0].trim().toLowerCase(java.util.Locale.ROOT);
        byte[] head;
        try (var input = file.getInputStream()) { head = input.readNBytes(32); }
        if (head.length < 12) throw invalid();
        if (mime.equals("audio/webm") && (head[0] & 255) == 0x1a && (head[1] & 255) == 0x45
                && (head[2] & 255) == 0xdf && (head[3] & 255) == 0xa3) return ".webm";
        String magic = new String(head, 0, 4, StandardCharsets.US_ASCII);
        if (mime.equals("audio/ogg") && magic.equals("OggS")) return ".ogg";
        if ((mime.equals("audio/mp4") || mime.equals("audio/x-m4a"))
                && new String(head, 4, 4, StandardCharsets.US_ASCII).equals("ftyp")) return ".m4a";
        throw invalid();
    }

    private static ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ghi âm phải là WebM, Ogg hoặc M4A hợp lệ, tối đa 8 MB");
    }
}
