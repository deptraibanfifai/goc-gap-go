package com.smartmessenger.call;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import com.smartmessenger.service.ChatService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CallServiceTest {
    @Mock ChatService chats;
    @Mock ConversationRepository conversations;
    @Mock ConversationMemberRepository members;
    @Mock UserRepository users;
    @Mock SimpMessagingTemplate broker;
    @InjectMocks CallService service;
    final ObjectMapper mapper = new ObjectMapper();
    final String id = "3e5b9b20-1e74-4e4c-929d-3dde1f032311";
    final String other = "3e5b9b20-1e74-4e4c-929d-3dde1f032312";
    User alice, bob;
    @BeforeEach void setup() {
        alice = User.builder().id(1L).username("alice").fullName("Alice").avatarUrl("/api/avatars/alice.png").status(UserStatus.ACTIVE).build();
        bob = User.builder().id(2L).username("bob").fullName("Bob").status(UserStatus.ACTIVE).build();
    }
    void room() {
        when(conversations.findById(10L)).thenReturn(Optional.of(Conversation.builder().id(10L).type(ConversationType.DIRECT).build()));
        when(members.findByConversationId(10L)).thenReturn(List.of(ConversationMember.builder().user(alice).build(), ConversationMember.builder().user(bob).build()));
        when(users.findById(1L)).thenReturn(Optional.of(alice));
    }
    CallService.Signal signal(String id, String type, String client) {
        return new CallService.Signal(id, 10L, type, client, mapper.valueToTree(Map.of("type", type.equals("invite") ? "offer" : "answer", "sdp", "v=0", "mode", "video")));
    }
    @Test void onlyFriendsMayInvite() {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chats).requireCanSend(10L, 1L);
        assertThrows(ResponseStatusException.class, () -> service.signal(1L, signal(id, "invite", "tab1")));
        verifyNoInteractions(broker);
    }
    @Test void inviteTargetsOnlyTheOtherUsersPrivateQueue() {
        room(); service.signal(1L, signal(id, "invite", "tab1"));
        ArgumentCaptor<Map> event = ArgumentCaptor.forClass(Map.class);
        verify(broker).convertAndSendToUser(eq("bob"), eq("/queue/calls"), event.capture());
        var json = mapper.valueToTree(event.getValue());
        assertEquals("/api/avatars/alice.png", json.path("from").path("avatarUrl").asText());
        assertEquals(1L, json.path("from").path("id").asLong());
        verify(broker, never()).convertAndSendToUser(eq("alice"), anyString(), any(Map.class));
    }
    @Test void outsiderCannotForwardCandidatesOrEndAnotherCall() {
        room(); service.signal(1L, signal(id, "invite", "tab1"));
        var error = assertThrows(ResponseStatusException.class, () -> service.signal(3L, signal(id, "end", "tab3")));
        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
    }
    @Test void rejectsAnOverlappingInviteAndFreesBothUsersAfterEnding() {
        room(); service.signal(1L, signal(id, "invite", "tab1"));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.signal(1L, signal(other, "invite", "tab1"))).getStatusCode());
        service.signal(1L, signal(id, "end", "tab1"));
        assertDoesNotThrow(() -> service.signal(1L, signal(other, "invite", "tab1")));
    }
    @Test void onlyOneReceivingTabCanAnswer() {
        room(); service.signal(1L, signal(id, "invite", "tab1"));
        service.signal(2L, signal(id, "answer", "tab2"));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.signal(2L, signal(id, "answer", "tab3"))).getStatusCode());
    }
    @Test void callerCannotAnswerTheirOwnOffer() {
        room(); service.signal(1L, signal(id, "invite", "tab1"));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.signal(1L, signal(id, "answer", "tab1"))).getStatusCode());
    }
}
