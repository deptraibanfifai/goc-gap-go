package com.smartmessenger.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartmessenger.dto.PollDto;
import com.smartmessenger.model.*;
import com.smartmessenger.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;

@Service
@RequiredArgsConstructor
public class PollService {
    private final GroupPollRepository polls;
    private final PollVoteRepository votes;
    private final ConversationRepository conversations;
    private final ConversationMemberRepository members;
    private final UserRepository users;
    private final ChatService chats;
    private final ObjectMapper json;

    private Conversation group(Long id, Long actor, boolean lock) {
        chats.requireMember(id, actor);
        var group = (lock ? conversations.findForPlaylist(id) : conversations.findById(id))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (group.getType() != ConversationType.GROUP) throw bad("Bình chọn chỉ dành cho nhóm");
        return group;
    }
    private boolean owner(Long id, Long actor) {
        return members.findByConversationIdAndUserId(id, actor)
                .map(m -> m.getRole() == MemberRole.OWNER).orElse(false);
    }
    private GroupPoll poll(Long id, Long pollId) {
        return polls.findByIdAndConversationId(pollId, id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy bình chọn"));
    }
    private ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
    private List<String> options(GroupPoll poll) {
        try { return json.readValue(poll.getOptionsJson(), new TypeReference<List<String>>() {}); }
        catch (Exception e) { throw new IllegalStateException("Invalid stored poll options", e); }
    }

    @Transactional(readOnly = true)
    public List<PollDto> list(Long id, Long actor, int page) {
        group(id, actor, false);
        if (page < 0) throw bad("Trang không hợp lệ");
        var rows = polls.list(id, PageRequest.of(page, 20));
        if (rows.isEmpty()) return List.of();
        boolean owner = owner(id, actor);
        var ids = rows.stream().map(GroupPoll::getId).toList();
        var totals = votes.summarize(ids);
        Map<Long, Integer> choices = new HashMap<>();
        votes.choices(ids, actor).forEach(v -> choices.put(v.getPoll().getId(), v.getOptionIndex()));
        return rows.stream().map(p -> {
            var options = options(p);
            var counts = new ArrayList<>(Collections.nCopies(options.size(), 0L));
            totals.stream().filter(t -> t.getPollId().equals(p.getId())).forEach(t -> counts.set(t.getOptionIndex(), t.getVotes()));
            return new PollDto(p.getId(), p.getQuestion(), options, counts, choices.getOrDefault(p.getId(), -1),
                    p.isClosed(), owner || actor.equals(p.getCreator().getId()), p.getCreator().getFullName());
        }).toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void create(Long id, Long actor, String question, List<String> options) {
        var group = group(id, actor, true);
        if (question == null || question.isBlank() || question.trim().length() > 200) throw bad("Câu hỏi cần có 1–200 ký tự");
        if (options == null || options.size() < 2 || options.size() > 6) throw bad("Cần từ 2 đến 6 lựa chọn");
        var clean = new ArrayList<String>();
        var unique = new HashSet<String>();
        for (String option : options) {
            if (option == null || option.isBlank() || option.trim().length() > 80) throw bad("Mỗi lựa chọn cần có 1–80 ký tự");
            option = option.trim();
            if (!unique.add(option.toLowerCase(Locale.ROOT))) throw bad("Các lựa chọn không được trùng nhau");
            clean.add(option);
        }
        String encoded;
        try { encoded = json.writeValueAsString(clean); }
        catch (Exception e) { throw new IllegalStateException(e); }
        polls.save(GroupPoll.builder().conversation(group).creator(users.getReferenceById(actor))
                .question(question.trim()).optionsJson(encoded).closed(false).build());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void vote(Long id, Long actor, Long pollId, Integer index) {
        group(id, actor, true);
        var poll = poll(id, pollId);
        if (poll.isClosed()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Bình chọn đã đóng");
        if (index == null || index < 0 || index >= options(poll).size()) throw bad("Lựa chọn không hợp lệ");
        var vote = votes.findByPollIdAndUserId(pollId, actor).orElseGet(() -> PollVote.builder()
                .poll(poll).user(users.getReferenceById(actor)).build());
        vote.setOptionIndex(index);
        votes.save(vote);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void close(Long id, Long actor, Long pollId) {
        group(id, actor, true);
        var poll = poll(id, pollId);
        if (!actor.equals(poll.getCreator().getId()) && !owner(id, actor))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ người tạo hoặc trưởng nhóm được đóng bình chọn");
        poll.setClosed(true);
    }
}
