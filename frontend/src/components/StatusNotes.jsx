import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { backendResourceUrl } from '../services/backendConfig';

export default function StatusNotes({ onSelectConversation }) {
  const { user } = useAuth();
  const { notes, conversations, onlineUserIds, startDirectChat } = useChat();
  const friends = new Set(conversations.filter(conv => conv.type === 'DIRECT')
    .flatMap(conv => conv.members?.filter(member => member.id !== user?.id).map(member => member.id) || []));
  const visible = notes.filter(note => note.id !== user?.id && friends.has(note.id)
    && note.statusText && Date.parse(note.statusExpiresAt) > Date.now());
  if (!visible.length) return null;
  return <div className="v2-notes" aria-label="Ghi chú của bạn bè">
    <div className="chat-notes-strip">
      {visible.map(note => <button key={note.id} type="button" className="chat-note-person"
        aria-label={`Nhắn tin với ${note.fullName}. Ghi chú: ${note.statusText}`}
        title={note.statusText}
        onClick={async () => { await startDirectChat(note.id); onSelectConversation?.(); }}>
        <span className="chat-note-avatar"><img src={backendResourceUrl(note.avatarUrl)} alt="" />
          {onlineUserIds.has(note.id) && <i className="chat-note-online" />}</span>
        <span className="chat-note-name">{note.fullName}</span>
        <span className="chat-note-content">{note.statusText}</span>
      </button>)}
    </div>
  </div>;
}
