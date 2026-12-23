package com.smartmessenger.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartmessenger.dto.ChatMessageDto;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.MessageRepository;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.*;
import org.springframework.web.server.ResponseStatusException;
import java.nio.file.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MessageForwardServiceTest {
    @Mock MessageRepository messages;
    @Mock ChatService chats;
    @Spy ObjectMapper json = new ObjectMapper();
    @InjectMocks MessageForwardService service;
    @TempDir Path root;

    @BeforeEach void prepare() {
        ReflectionTestUtils.setField(service, "uploadDir", root.toString());
        TransactionSynchronizationManager.initSynchronization();
    }
    @AfterEach void cleanup() { TransactionSynchronizationManager.clearSynchronization(); }
    Message message(MessageType type, String content) {
        return Message.builder().id(5L).messageType(type).content(content)
                .conversation(Conversation.builder().id(10L).build()).build();
    }
    @Test
    void sourceAccessIsRequiredBeforeCopyingContent() {
        when(messages.findForSaving(5L)).thenReturn(Optional.of(message(MessageType.TEXT, "private")));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireMember(10L, 1L);
        assertThrows(ResponseStatusException.class, () -> service.forward(5L, 1L, 20L));
        verify(chats, never()).saveAndBroadcastMessage(any(), any(), any(), any(), any(), anyBoolean());
    }
    @Test
    void destinationPermissionIsRequired() {
        when(messages.findForSaving(5L)).thenReturn(Optional.of(message(MessageType.TEXT, "private")));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireCanSend(20L, 1L);
        assertThrows(ResponseStatusException.class, () -> service.forward(5L, 1L, 20L));
    }
    @Test
    void copiesAttachmentIntoTargetSoRecipientDoesNotNeedSourceMembership() throws Exception {
        String name = UUID.randomUUID() + ".txt";
        Files.createDirectories(root.resolve("10"));
        Files.writeString(root.resolve("10").resolve(name), "hello");
        when(messages.findForSaving(5L)).thenReturn(Optional.of(message(MessageType.FILE, "/api/files/10/" + name)));
        when(chats.saveAndBroadcastMessage(eq(20L), eq(1L), anyString(), eq(MessageType.FILE), isNull(), eq(true)))
                .thenAnswer(invocation -> ChatMessageDto.builder().content(invocation.getArgument(2)).build());
        var result = service.forward(5L, 1L, 20L);
        assertTrue(result.getContent().startsWith("/api/files/20/"));
        assertEquals("hello", Files.readString(root.resolve(result.getContent().substring("/api/files/".length()))));
    }
    @Test
    void failedTransactionRemovesCopiedFiles() throws Exception {
        String name = UUID.randomUUID() + ".txt";
        Files.createDirectories(root.resolve("10"));
        Files.writeString(root.resolve("10").resolve(name), "hello");
        when(messages.findForSaving(5L)).thenReturn(Optional.of(message(MessageType.FILE, "/api/files/10/" + name)));
        when(chats.saveAndBroadcastMessage(eq(20L), eq(1L), anyString(), eq(MessageType.FILE), isNull(), eq(true)))
                .thenThrow(new IllegalStateException("save failed"));
        assertThrows(IllegalStateException.class, () -> service.forward(5L, 1L, 20L));
        TransactionSynchronizationManager.getSynchronizations().forEach(sync -> sync.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));
        try (var files = Files.list(root.resolve("20"))) { assertEquals(0, files.count()); }
    }
    @Test
    void rejectsAttachmentsPointingOutsideSourceAndDeletedMessages() {
        var source = message(MessageType.IMAGE, "/api/files/99/" + UUID.randomUUID() + ".png");
        when(messages.findForSaving(5L)).thenReturn(Optional.of(source));
        assertThrows(ResponseStatusException.class, () -> service.forward(5L, 1L, 20L));
        source.setDeleted(true);
        assertThrows(ResponseStatusException.class, () -> service.forward(5L, 1L, 20L));
    }
}
