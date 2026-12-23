package com.smartmessenger.service;

import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SavedMessageServiceTest {
    @Mock SavedMessageRepository saved;
    @Mock MessageRepository messages;
    @Mock UserRepository users;
    @Mock ChatService chats;
    @InjectMocks SavedMessageService service;
    Message message;

    @BeforeEach
    void prepare() {
        message = Message.builder().id(9L).content("Nội dung hiện tại")
                .conversation(Conversation.builder().id(10L).title("Nhóm học").build()).build();
    }

    @Test
    void rejectsSavingAnotherConversationsMessage() {
        when(messages.findForSaving(9L)).thenReturn(Optional.of(message));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireMember(10L, 2L);
        var error = assertThrows(ResponseStatusException.class, () -> service.save(2L, 9L));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verifyNoInteractions(saved, users);
    }

    @Test
    void refusesDeletedMessages() {
        message.setDeleted(true);
        when(messages.findForSaving(9L)).thenReturn(Optional.of(message));
        var error = assertThrows(ResponseStatusException.class, () -> service.save(2L, 9L));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verifyNoInteractions(saved, users);
    }

    @Test
    void repeatedSaveKeepsOriginalBookmark() {
        when(messages.findForSaving(9L)).thenReturn(Optional.of(message));
        when(saved.existsByUserIdAndMessageId(2L, 9L)).thenReturn(true);
        service.save(2L, 9L);
        verify(chats).requireMember(10L, 2L);
        verify(saved, never()).save(any());
    }

    @Test
    void savesForAuthenticatedUserOnly() {
        var user = User.builder().id(2L).build();
        when(messages.findForSaving(9L)).thenReturn(Optional.of(message));
        when(users.getReferenceById(2L)).thenReturn(user);
        service.save(2L, 9L);
        var bookmark = ArgumentCaptor.forClass(SavedMessage.class);
        verify(saved).save(bookmark.capture());
        assertSame(user, bookmark.getValue().getUser());
        assertSame(message, bookmark.getValue().getMessage());
        assertNotNull(bookmark.getValue().getSavedAt());
    }

    @Test
    void removeIsScopedToOwnerEvenAfterLeavingConversation() {
        when(messages.findForSaving(9L)).thenReturn(Optional.of(message));
        service.remove(2L, 9L);
        verify(saved).deleteByUserIdAndMessageId(2L, 9L);
        verifyNoInteractions(chats, users);
    }

    @Test
    void idsRequireCurrentMembership() {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireMember(10L, 2L);
        assertThrows(ResponseStatusException.class, () -> service.ids(2L, 10L));
        verifyNoInteractions(saved);
    }

    @Test
    void listUsesOwnerAndBoundedPagesAndCurrentMessageContent() {
        var bookmark = SavedMessage.builder().message(message).savedAt(LocalDateTime.now()).build();
        when(saved.findVisible(2L, PageRequest.of(1, 30))).thenReturn(List.of(bookmark));
        var result = service.list(2L, 1);
        assertEquals("Nội dung hiện tại", result.get(0).message().getContent());
        assertEquals("Nhóm học", result.get(0).conversationTitle());
        assertThrows(ResponseStatusException.class, () -> service.list(2L, -1));
    }
}
