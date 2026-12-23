package com.smartmessenger.service;
import com.smartmessenger.dto.UserReportDto;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReportServiceTest {
    @Mock UserReportRepository reports;
    @Mock UserRepository users;
    @Mock MessageRepository messages;
    @Mock ChatService chat;
    @Mock EntityManager em;
    ReportService service;
    User actor;
    @BeforeEach void setup() {
        service = new ReportService(reports, users, messages, chat, em);
        actor = User.builder().id(1L).fullName("Reporter").role(Role.ROLE_USER).status(UserStatus.ACTIVE).build();
        when(users.findById(1L)).thenReturn(Optional.of(actor));
    }
    void bad(Runnable action) { assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class, action::run).getStatusCode()); }
    @Test void rejectsMissingTargetAndInvalidReason() {
        bad(() -> service.create(1L, new UserReportDto.Create(null,null,"SPAM","")));
        bad(() -> service.create(1L, new UserReportDto.Create(2L,null,"UNKNOWN","")));
        verifyNoInteractions(reports);
    }
    @Test void rejectsSelfAndAdminTarget() {
        bad(() -> service.create(1L, new UserReportDto.Create(1L,null,"SPAM","")));
        when(users.findById(2L)).thenReturn(Optional.of(User.builder().id(2L).role(Role.ROLE_ADMIN).build()));
        bad(() -> service.create(1L, new UserReportDto.Create(2L,null,"SPAM","")));
        verifyNoInteractions(reports);
    }
    @Test void cannotReportMessageOutsideConversation() {
        Message msg = Message.builder().id(3L).conversation(Conversation.builder().id(4L).build()).build();
        when(messages.findById(3L)).thenReturn(Optional.of(msg));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(chat).requireMember(4L,1L);
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
            () -> service.create(1L,new UserReportDto.Create(null,3L,"HARASSMENT",""))).getStatusCode());
        verifyNoInteractions(reports);
    }
    @Test void validatesDecisionAndRequiresAdmin() {
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
            () -> service.decide(1L,3L,new UserReportDto.Decision("RESOLVED",""))).getStatusCode());
        actor.setRole(Role.ROLE_ADMIN);
        bad(() -> service.decide(1L,3L,new UserReportDto.Decision("OPEN","")));
        bad(() -> service.decide(1L,3L,new UserReportDto.Decision("RESOLVED","x".repeat(2001))));
        verifyNoInteractions(reports);
    }
    @Test void reportSnapshotsMessageAndCapsRate() {
        User target = User.builder().id(2L).fullName("Target").role(Role.ROLE_USER).build();
        Message msg = Message.builder().id(3L).sender(target).messageType(MessageType.TEXT)
            .content("x".repeat(4100)).conversation(Conversation.builder().id(4L).build()).build();
        when(messages.findById(3L)).thenReturn(Optional.of(msg));
        when(users.findById(2L)).thenReturn(Optional.of(target));
        service.create(1L,new UserReportDto.Create(null,3L,"SPAM","details"));
        verify(reports).save(argThat(r -> r.getMessageId().equals(3L) && r.getMessageSnapshot().length() == 4000 && r.getTarget() == target));
        when(reports.countByReporterIdAndCreatedAtAfter(eq(1L),any())).thenReturn(5L);
        assertEquals(HttpStatus.TOO_MANY_REQUESTS,assertThrows(ResponseStatusException.class,
            () -> service.create(1L,new UserReportDto.Create(2L,null,"SPAM",""))).getStatusCode());
    }
    @Test void decisionRetriesPreserveOriginalReviewerAndRejectChanges() {
        actor.setRole(Role.ROLE_ADMIN);
        UserReport report = new UserReport(); report.setId(3L); report.setReporter(actor); report.setTarget(actor);
        report.setStatus(UserReport.Status.RESOLVED); report.setAdminNote("done");
        when(reports.findForReview(3L)).thenReturn(Optional.of(report));
        assertEquals(UserReport.Status.RESOLVED,service.decide(1L,3L,new UserReportDto.Decision("RESOLVED","done")).status());
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
            () -> service.decide(1L,3L,new UserReportDto.Decision("DISMISSED","done"))).getStatusCode());
        assertNull(report.getReviewer());
    }
}
