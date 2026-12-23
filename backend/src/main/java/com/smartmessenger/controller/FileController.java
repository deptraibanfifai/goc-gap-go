package com.smartmessenger.controller;

import com.smartmessenger.dto.ChatMessageDto;
import com.smartmessenger.model.MessageType;
import com.smartmessenger.security.UserDetailsImpl;
import com.smartmessenger.service.ChatService;
import com.smartmessenger.service.VoiceUploadValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.file.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
public class FileController {
    private final ChatService chatService;
    @Value("${app.upload-dir:uploads}") private String uploadDir;
    private static final Set<String> TYPES = Set.of("image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain");
    private static final Set<String> ALBUM_TYPES = Set.of("image/png", "image/jpeg", "image/webp");
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final long ALBUM_FILE_LIMIT = 8L * 1024 * 1024;

    @PostMapping(value = "/{conversationId}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChatMessageDto upload(@PathVariable Long conversationId, @RequestParam("file") MultipartFile file,
                                 @AuthenticationPrincipal UserDetailsImpl principal) throws IOException {
        chatService.requireCanSend(conversationId, principal.getId());
        String contentType = file.getContentType();
        if (file.isEmpty() || file.getSize() > 20L * 1024 * 1024 || contentType == null || !TYPES.contains(contentType))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tệp phải là PNG/JPEG/WebP/PDF/TXT, tối đa 20 MB");
        String extension = switch (contentType) {
            case "image/png" -> ".png";
            case "image/jpeg" -> ".jpg";
            case "image/webp" -> ".webp";
            case "application/pdf" -> ".pdf";
            default -> ".txt";
        };
        String id = UUID.randomUUID() + extension;
        Path folder = Path.of(uploadDir).toAbsolutePath().normalize().resolve(conversationId.toString());
        Files.createDirectories(folder);
        Path path = folder.resolve(id);
        try (var input = file.getInputStream()) { Files.copy(input, path, StandardCopyOption.REPLACE_EXISTING); }
        try {
            return chatService.saveAndBroadcastMessage(conversationId, principal.getId(),
                    "/api/files/" + conversationId + "/" + id,
                    contentType.startsWith("image/") ? MessageType.IMAGE : MessageType.FILE);
        } catch (RuntimeException e) {
            Files.deleteIfExists(path);
            throw e;
        }
    }

    @PostMapping(value = "/{conversationId}/voice", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChatMessageDto voice(@PathVariable Long conversationId, @RequestParam("file") MultipartFile file,
                                @AuthenticationPrincipal UserDetailsImpl principal) throws IOException {
        chatService.requireCanSend(conversationId, principal.getId());
        String name = UUID.randomUUID() + VoiceUploadValidator.extension(file);
        Path folder = Path.of(uploadDir).toAbsolutePath().normalize().resolve(conversationId.toString());
        Files.createDirectories(folder);
        Path path = folder.resolve(name);
        try {
            file.transferTo(path);
            return chatService.saveAndBroadcastMessage(conversationId, principal.getId(),
                    "/api/files/" + conversationId + "/" + name, MessageType.AUDIO);
        } catch (RuntimeException | IOException error) {
            Files.deleteIfExists(path);
            throw error;
        }
    }

    @PostMapping(value = "/{conversationId}/album", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChatMessageDto album(@PathVariable Long conversationId, @RequestParam("files") List<MultipartFile> files,
                                @RequestParam(value = "caption", defaultValue = "") String caption,
                                @AuthenticationPrincipal UserDetailsImpl principal) throws IOException {
        chatService.requireCanSend(conversationId, principal.getId());
        if (files == null || files.isEmpty() || files.size() > 10)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chọn từ 1 đến 10 ảnh");
        String text = caption.trim();
        if (text.length() > 2000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chú thích tối đa 2000 ký tự");
        List<Path> stored = new ArrayList<>();
        List<String> urls = new ArrayList<>();
        try {
            Path folder = Path.of(uploadDir).toAbsolutePath().normalize().resolve(conversationId.toString());
            Files.createDirectories(folder);
            for (MultipartFile file : files) {
                String contentType = file.getContentType();
                if (file.isEmpty() || file.getSize() > ALBUM_FILE_LIMIT || contentType == null || !ALBUM_TYPES.contains(contentType))
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mỗi ảnh phải là PNG, JPEG hoặc WebP, tối đa 8 MB");
                String extension = switch (contentType) {
                    case "image/png" -> ".png";
                    case "image/jpeg" -> ".jpg";
                    default -> ".webp";
                };
                String id = UUID.randomUUID() + extension;
                Path path = folder.resolve(id);
                try (var input = file.getInputStream()) { Files.copy(input, path, StandardCopyOption.REPLACE_EXISTING); }
                stored.add(path);
                urls.add("/api/files/" + conversationId + "/" + id);
            }
            String payload = albumPayload(text, urls);
            if (payload.length() > 4000)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bài ảnh quá dài");
            return chatService.saveAndBroadcastMessage(conversationId, principal.getId(), payload, MessageType.IMAGE);
        } catch (RuntimeException | IOException e) {
            for (Path path : stored) Files.deleteIfExists(path);
            throw e;
        }
    }

    static String albumPayload(String caption, List<String> urls) throws IOException {
        return JSON.writeValueAsString(Map.of("caption", caption, "images", urls));
    }

    @GetMapping("/{conversationId}/{fileId}")
    public ResponseEntity<Resource> download(@PathVariable Long conversationId, @PathVariable String fileId,
                                              @AuthenticationPrincipal UserDetailsImpl principal) throws IOException {
        chatService.requireMember(conversationId, principal.getId());
        if (!fileId.matches("[0-9a-f-]{36}\\.(png|jpg|webp|pdf|txt|webm|ogg|m4a)")) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        Path path = Path.of(uploadDir).toAbsolutePath().normalize().resolve(conversationId.toString()).resolve(fileId);
        if (!Files.isRegularFile(path)) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String mime = fileId.endsWith(".webm") ? "audio/webm" : fileId.endsWith(".ogg") ? "audio/ogg"
                : fileId.endsWith(".m4a") ? "audio/mp4" : Files.probeContentType(path);
        boolean image = fileId.endsWith(".png") || fileId.endsWith(".jpg") || fileId.endsWith(".webp");
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(mime == null ? "application/octet-stream" : mime))
                .header(HttpHeaders.CONTENT_DISPOSITION, ((image || mime != null && mime.startsWith("audio/")) ? "inline" : "attachment") + "; filename=\"" + fileId + "\"")
                .body(new UrlResource(path.toUri()));
    }
}
