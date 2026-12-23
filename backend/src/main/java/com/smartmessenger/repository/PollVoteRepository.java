package com.smartmessenger.repository;

import com.smartmessenger.model.PollVote;
import org.springframework.data.jpa.repository.*;
import java.util.*;

public interface PollVoteRepository extends JpaRepository<PollVote, Long> {
    Optional<PollVote> findByPollIdAndUserId(Long pollId, Long userId);
    interface Total { Long getPollId(); int getOptionIndex(); long getVotes(); }
    @Query("select v.poll.id as pollId, v.optionIndex as optionIndex, count(v) as votes from PollVote v where v.poll.id in :ids group by v.poll.id, v.optionIndex")
    List<Total> summarize(List<Long> ids);
    @Query("select v from PollVote v where v.poll.id in :ids and v.user.id = :actor")
    List<PollVote> choices(List<Long> ids, Long actor);
}
