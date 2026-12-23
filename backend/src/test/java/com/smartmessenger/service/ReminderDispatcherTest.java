package com.smartmessenger.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@ExtendWith(MockitoExtension.class)
class ReminderDispatcherTest {
  @Mock GroupReminderRepository reminders;
  @Mock ConversationMemberRepository members;
  @Mock UserNotificationRepository notifications;
  @Mock SimpMessagingTemplate messaging;
  @InjectMocks ReminderDispatcher dispatcher;

  @AfterEach
  void cleanup() {
    if (TransactionSynchronizationManager.isSynchronizationActive())
      TransactionSynchronizationManager.clearSynchronization();
  }

  @Test
  void deliversOnlyAfterCommitAndSkipsCompletedBatch() {
    GroupReminder r = new GroupReminder();
    r.setConversation(Conversation.builder().id(1L).title("Group").build());
    r.setTitle("Meet");
    when(reminders.lockDue(any(), any())).thenReturn(List.of(r), List.of());
    User u =
        User.builder()
            .id(2L)
            .username("alice")
            .status(UserStatus.ACTIVE)
            .role(Role.ROLE_USER)
            .build();
    when(members.findByConversationId(1L))
        .thenReturn(List.of(ConversationMember.builder().user(u).build()));
    TransactionSynchronizationManager.initSynchronization();
    dispatcher.dispatch();
    verify(notifications).saveAndFlush(any());
    verifyNoInteractions(messaging);
    assertNotNull(r.getDeliveredAt());
    TransactionSynchronizationManager.getSynchronizations().forEach(s -> s.afterCommit());
    verify(messaging)
        .convertAndSendToUser(eq("alice"), eq("/queue/notifications"), any(Object.class));
    dispatcher.dispatch();
    verify(notifications, times(1)).saveAndFlush(any());
  }

  @Test
  void databaseFailureDoesNotMarkDeliveredOrSend() {
    GroupReminder r = new GroupReminder();
    r.setConversation(Conversation.builder().id(1L).title("Group").build());
    r.setTitle("Meet");
    when(reminders.lockDue(any(), any())).thenReturn(List.of(r));
    when(members.findByConversationId(1L))
        .thenReturn(
            List.of(
                ConversationMember.builder()
                    .user(User.builder().id(2L).username("a").build())
                    .build()));
    when(notifications.saveAndFlush(any())).thenThrow(new IllegalStateException("db unavailable"));
    TransactionSynchronizationManager.initSynchronization();
    assertThrows(IllegalStateException.class, () -> dispatcher.dispatch());
    assertNull(r.getDeliveredAt());
    assertTrue(TransactionSynchronizationManager.getSynchronizations().isEmpty());
    verifyNoInteractions(messaging);
  }
}
