package com.smartmessenger.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class ReminderServiceTest {
  @Mock ChatService chat;
  @Mock ConversationRepository conversations;
  @Mock ConversationMemberRepository members;
  @Mock GroupReminderRepository reminders;
  @Mock UserNotificationRepository notifications;
  @Mock ConversationPreferenceRepository preferences;
  @InjectMocks ReminderService service;
  Conversation group;

  @BeforeEach
  void setup() {
    group = Conversation.builder().id(1L).type(ConversationType.GROUP).build();
  }

  void lock() {
    when(conversations.findForPlaylist(1L)).thenReturn(Optional.of(group));
  }

  @Test
  void rejectsMissingMembershipBeforeReadingReminders() {
    lock();
    doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN))
        .when(chat)
        .requireMember(1L, 2L);
    assertThrows(ResponseStatusException.class, () -> service.list(1L, 2L, 0));
    verifyNoInteractions(reminders);
  }

  @Test
  void rejectsPastAndMissingTimezone() {
    lock();
    assertThrows(
        ResponseStatusException.class,
        () -> service.create(1L, 2L, "test", Instant.now().minusSeconds(5).toString()));
    assertThrows(
        ResponseStatusException.class, () -> service.create(1L, 2L, "test", "2030-01-01T10:00:00"));
    verify(reminders, never()).save(any());
  }

  @Test
  void cannotCancelOthersReminder() {
    lock();
    GroupReminder r = new GroupReminder();
    r.setConversation(group);
    r.setCreator(User.builder().id(3L).build());
    when(reminders.findByIdAndConversationId(4L, 1L)).thenReturn(Optional.of(r));
    when(members.findByConversationIdAndUserId(1L, 2L))
        .thenReturn(Optional.of(ConversationMember.builder().role(MemberRole.MEMBER).build()));
    assertThrows(ResponseStatusException.class, () -> service.cancel(1L, 4L, 2L));
    verify(reminders, never()).delete(any());
  }

  @Test
  void readIsScopedToActor() {
    when(notifications.findByIdAndUserId(4L, 2L)).thenReturn(Optional.empty());
    assertThrows(ResponseStatusException.class, () -> service.read(4L, 2L));
    verify(notifications).findByIdAndUserId(4L, 2L);
  }

  @Test
  void muteListIsScopedToActor() {
    when(preferences.muted(eq(2L), any())).thenReturn(List.of(1L));
    assertEquals(List.of(1L), service.muted(2L));
    verify(preferences).muted(eq(2L), any());
  }

  @Test
  void invalidMuteDurationDoesNotPersist() {
    lock();
    assertThrows(ResponseStatusException.class, () -> service.mute(1L, 2L, 5));
    verifyNoInteractions(preferences);
  }
}
