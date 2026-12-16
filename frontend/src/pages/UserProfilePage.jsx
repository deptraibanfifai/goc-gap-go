import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import SocialProfile from '../components/SocialProfile';
import './Community.css';

export default function UserProfilePage() {
  const { userId } = useParams();
  return <div className={`community-page social-community ${localStorage.getItem('goc_gap_go_theme') === 'dark' ? 'is-dark' : ''}`}>
    <header className="community-topbar social-profile-topbar"><Link className="community-brand" to="/"><img src="/images/goc-gap-go-logo.svg" alt="" /><span>Góc Gặp Gỡ</span></Link><Link to="/"><ArrowLeft size={18} /> Bảng tin</Link><Link to="/chat"><MessageCircle size={18} /> Messenger</Link></header>
    <main className="social-profile-standalone"><SocialProfile userId={userId} /></main>
  </div>;
}
