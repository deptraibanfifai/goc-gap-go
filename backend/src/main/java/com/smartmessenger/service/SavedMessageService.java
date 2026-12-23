package com.smartmessenger.service;

import com.smartmessenger.dto.ChatMessageDto;
import com.smartmessenger.dto.SavedMessageDto;
import com.smartmessenger.model.SavedMessage;
import com.smartmessenger.repository.MessageRepository;
import com.smartmessenger.repository.SavedMessageRepository;
import com.smartmessenger.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class SavedMessageService {
    private final SavedMessageRepository savedMessages;
    private final MessageRepository messages;
    private final UserRepository users;
    private final ChatService chats;

    @Transactional
    public void save(Long actor, Long messageId) {
        // Lock the message so concurrent save requests remain idempotent.
        var message = messages.findForSaving(messageId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        chats.requireMember(message.getConversation().getId(), actor);
        if (message.isDeleted())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tin nhắn đã bị xóa");
        if (!savedMessages.existsByUserIdAndMessageId(actor, messageId)) {
            savedMessages.save(SavedMessage.builder().user(users.getReferenceById(actor))
                    .message(message).savedAt(LocalDateTime.now()).build());
        }
    }

    @Transactional
    public void remove(Long actor, Long messageId) {
        // A member who left the group can still remove their own bookmark.
        if (messages.findForSaving(messageId).isPresent())
            savedMessages.deleteByUserIdAndMessageId(actor, messageId);
    }

    @Transactional(readOnly = true)
    public List<SavedMessageDto> list(Long actor, int page) {
        if (page < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return savedMessages.findVisible(actor, PageRequest.of(page, 30)).stream()
                .map(saved -> new SavedMessageDto(ChatMessageDto.fromEntity(saved.getMessage()),
                        saved.getMessage().getConversation().getTitle(), saved.getSavedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Long> ids(Long actor, Long conversationId) {
        chats.requireMember(conversationId, actor);
        return savedMessages.findMessageIds(actor, conversationId);
    }
}
