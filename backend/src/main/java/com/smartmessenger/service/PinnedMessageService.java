package com.smartmessenger.service;

import com.smartmessenger.dto.ChatMessageDto;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PinnedMessageService {
    private final PinnedMessageRepository pins;
    private final MessageRepository messages;
    private final ConversationRepository conversations;
    private final ConversationMemberRepository members;
    private final ChatService chats;

    @Transactional(readOnly = true)
    public List<ChatMessageDto> list(Long id, Long actor) {
        chats.requireMember(id, actor);
        return pins.visible(id).stream().map(pin -> ChatMessageDto.fromEntity(pin.getMessage())).toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void set(Long id, Long actor, Long messageId, boolean pinned) {
        chats.requireCanSend(id, actor);
        var conversation = conversations.findForPlaylist(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (conversation.getType() == ConversationType.GROUP && !members.findByConversationIdAndUserId(id, actor)
                .map(member -> member.getRole() == MemberRole.OWNER).orElse(false))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ trưởng nhóm được ghim hoặc bỏ ghim");
        var message = messages.findById(messageId).filter(m -> m.getConversation().getId().equals(id))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!pinned) { pins.deleteByMessageId(messageId); return; }
        if (message.isDeleted() || message.getMessageType() == MessageType.SYSTEM)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể ghim tin nhắn này");
        if (pins.existsByMessageId(messageId)) return;
        if (pins.visible(id).size() >= 5)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mỗi cuộc trò chuyện ghim tối đa 5 tin");
        pins.save(PinnedMessage.builder().message(message).pinnedAt(Instant.now()).build());
    }
}
