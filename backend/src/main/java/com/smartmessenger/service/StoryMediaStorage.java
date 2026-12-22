package com.smartmessenger.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class StoryMediaStorage {
    private static final long MAX_IMAGE_SIZE = 8L * 1024 * 1024;
    private final Path root;

    public StoryMediaStorage(@Value("${app.upload-dir:uploads}") String uploadDir) {
        root = Path.of(uploadDir).toAbsolutePath().normalize().resolve("stories");
    }

    public String store(Long storyId, MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) throw new ResponseStatusException(BAD_REQUEST, "Ảnh không được để trống");
        if (file.getSize() > MAX_IMAGE_SIZE) throw new ResponseStatusException(BAD_REQUEST, "Mỗi ảnh tối đa 8 MB");
        String extension = ImageUploadValidator.validate(file);
        String mediaId = UUID.randomUUID() + "." + extension;
        Path directory = root.resolve(storyId.toString());
        Files.createDirectories(directory);
        Path target = resolve(storyId, mediaId);
        try {
            file.transferTo(target);
            return mediaId;
        } catch (IOException | RuntimeException error) {
            Files.deleteIfExists(target);
            throw error;
        }
    }

    public ResponseEntity<Resource> read(Long storyId, String mediaId) throws IOException {
        Path path = resolve(storyId, mediaId);
        if (!Files.isRegularFile(path)) throw new ResponseStatusException(NOT_FOUND);
        Resource resource = new UrlResource(path.toUri());
        String subtype = mediaId.substring(mediaId.lastIndexOf('.') + 1);
        MediaType mediaType = switch (subtype) {
            case "png" -> MediaType.IMAGE_PNG;
            case "jpg" -> MediaType.IMAGE_JPEG;
            case "webp" -> MediaType.parseMediaType("image/webp");
            default -> throw new ResponseStatusException(NOT_FOUND);
        };
        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(resource);
    }

    public void deleteStory(Long storyId, List<String> mediaIds) throws IOException {
        Path directory = root.resolve(storyId.toString());
        for (String mediaId : mediaIds) Files.deleteIfExists(resolve(storyId, mediaId));
        Files.deleteIfExists(directory);
    }

    private Path resolve(Long storyId, String mediaId) {
        if (mediaId == null || !mediaId.matches("[0-9a-fA-F-]{36}\\.(png|jpg|webp)"))
            throw new ResponseStatusException(NOT_FOUND);
        Path directory = root.resolve(storyId.toString()).normalize();
        Path path = directory.resolve(mediaId).normalize();
        if (!path.startsWith(directory)) throw new ResponseStatusException(NOT_FOUND);
        return path;
    }
}
