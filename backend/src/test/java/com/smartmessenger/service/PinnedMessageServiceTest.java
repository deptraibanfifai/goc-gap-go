package com.smartmessenger.service;

import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PinnedMessageServiceTest {
    @Mock PinnedMessageRepository pins;
    @Mock MessageRepository messages;
    @Mock ConversationRepository conversations;
    @Mock ConversationMemberRepository members;
    @Mock ChatService chats;
    @InjectMocks PinnedMessageService service;

    void owner() {
        when(conversations.findForPlaylist(10L)).thenReturn(Optional.of(
                Conversation.builder().id(10L).type(ConversationType.GROUP).build()));
        when(members.findByConversationIdAndUserId(10L, 1L)).thenReturn(Optional.of(
                ConversationMember.builder().role(MemberRole.OWNER).build()));
    }
    Message message() {
        return Message.builder().id(5L).content("Important").conversation(Conversation.builder().id(10L).build()).build();
    }

    @Test
    void nonMembersCannotReadPins() {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireMember(10L, 1L);
        assertThrows(ResponseStatusException.class, () -> service.list(10L, 1L));
        verifyNoInteractions(pins, messages);
    }
    @Test
    void onlyOwnerCanManageGroupPins() {
        when(conversations.findForPlaylist(10L)).thenReturn(Optional.of(
                Conversation.builder().id(10L).type(ConversationType.GROUP).build()));
        assertThrows(ResponseStatusException.class, () -> service.set(10L, 1L, 5L, true));
        verifyNoInteractions(pins, messages);
    }
    @Test
    void cannotPinMessageFromAnotherConversation() {
        owner();
        var message = message();
        message.getConversation().setId(20L);
        when(messages.findById(5L)).thenReturn(Optional.of(message));
        assertThrows(ResponseStatusException.class, () -> service.set(10L, 1L, 5L, true));
        verifyNoInteractions(pins);
    }
    @Test
    void pinningIsIdempotentAndDeletedMessagesAreRejected() {
        owner();
        var message = message();
        when(messages.findById(5L)).thenReturn(Optional.of(message));
        when(pins.existsByMessageId(5L)).thenReturn(true);
        service.set(10L, 1L, 5L, true);
        verify(pins, never()).save(any());
        message.setDeleted(true);
        assertThrows(ResponseStatusException.class, () -> service.set(10L, 1L, 5L, true));
    }
    @Test
    void pinCountIsLimited() {
        owner();
        when(messages.findById(5L)).thenReturn(Optional.of(message()));
        when(pins.visible(10L)).thenReturn(Collections.nCopies(5, new PinnedMessage()));
        assertThrows(ResponseStatusException.class, () -> service.set(10L, 1L, 5L, true));
        verify(pins, never()).save(any());
    }
}
