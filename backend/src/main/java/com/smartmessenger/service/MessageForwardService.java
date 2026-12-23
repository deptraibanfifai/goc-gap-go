package com.smartmessenger.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartmessenger.dto.ChatMessageDto;
import com.smartmessenger.model.MessageType;
import com.smartmessenger.repository.MessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.*;
import java.util.*;

@Service
@RequiredArgsConstructor
public class MessageForwardService {
    private final MessageRepository messages;
    private final ChatService chats;
    private final ObjectMapper json;
    @Value("${app.upload-dir:uploads}") private String uploadDir;

    @Transactional(rollbackFor = IOException.class)
    public ChatMessageDto forward(Long messageId, Long actor, Long destination) throws IOException {
        var source = messages.findForSaving(messageId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        Long origin = source.getConversation().getId();
        chats.requireMember(origin, actor);
        chats.requireCanSend(destination, actor);
        if (source.isDeleted() || source.getMessageType() == MessageType.SYSTEM)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể chuyển tiếp tin nhắn này");

        List<Path> copies = new ArrayList<>();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCompletion(int status) {
                if (status == STATUS_COMMITTED) return;
                for (Path file : copies) {
                    try { Files.deleteIfExists(file); }
                    catch (IOException error) { org.slf4j.LoggerFactory.getLogger(MessageForwardService.class).warn("Không dọn được tệp chuyển tiếp {}", file.getFileName()); }
                }
            }
        });

        String content = source.getContent();
        MessageType type = source.getMessageType() == MessageType.AI ? MessageType.TEXT : source.getMessageType();
        if (type == MessageType.IMAGE && content.startsWith("{")) {
            var album = json.readTree(content);
            var images = album.get("images");
            if (images == null || !images.isArray() || images.isEmpty() || images.size() > 10)
                throw invalidAttachment();
            var caption = album.path("caption").asText("");
            if (caption.length() > 2000) throw invalidAttachment();
            List<String> urls = new ArrayList<>();
            for (var image : images) {
                if (!image.isTextual()) throw invalidAttachment();
                urls.add(copy(image.asText(), origin, destination, copies));
            }
            content = json.writeValueAsString(Map.of("images", urls, "caption", caption));
        } else if (type == MessageType.IMAGE || type == MessageType.FILE || type == MessageType.AUDIO) {
            content = copy(content, origin, destination, copies);
        }
        return chats.saveAndBroadcastMessage(destination, actor, content, type, null, true);
    }

    private String copy(String url, Long origin, Long destination, List<Path> copies) throws IOException {
        String prefix = "/api/files/" + origin + "/";
        if (!url.startsWith(prefix)) throw invalidAttachment();
        String name = url.substring(prefix.length());
        if (!name.matches("[0-9a-f-]{36}\\.(png|jpg|webp|pdf|txt|webm|ogg|m4a)")) throw invalidAttachment();
        Path root = Path.of(uploadDir).toAbsolutePath().normalize();
        Path source = root.resolve(origin.toString()).resolve(name);
        if (!Files.isRegularFile(source) || Files.size(source) > 20L * 1024 * 1024)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Tệp gốc không còn khả dụng");
        String next = UUID.randomUUID() + name.substring(name.lastIndexOf('.'));
        Path target = root.resolve(destination.toString()).resolve(next);
        Files.createDirectories(target.getParent());
        copies.add(target);
        Files.copy(source, target);
        return "/api/files/" + destination + "/" + next;
    }

    private ResponseStatusException invalidAttachment() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tệp đính kèm không thuộc cuộc trò chuyện gốc");
    }
}
