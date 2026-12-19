import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, MessageSquare, Send } from 'lucide-react';
import type {
  VerdictComment,
  VerdictCommentTag,
  VerdictLanguage,
} from '../types/hvslot';
import {
  fetchApprovedVerdictComments,
  submitVerdictComment,
  VERDICT_COMMENT_TAGS,
} from '../services/verdictService';

interface VerdictCommentsSectionProps {
  postSlug: string;
  language: VerdictLanguage;
}

const TAG_LABELS: Record<VerdictCommentTag, { en: string; vi: string; style: string }> = {
  Question: {
    en: 'Question',
    vi: 'Câu hỏi',
    style: 'border-[#D9C7A3] bg-[#FAF6EC] text-[#6B4E1B]',
  },
  'Local Update': {
    en: 'Local Update',
    vi: 'Cập nhật thực tế',
    style: 'border-[#C6DACB] bg-[#F2F7F3] text-[#285434]',
  },
  Note: {
    en: 'Note',
    vi: 'Ghi chú',
    style: 'border-[#DED9D0] bg-[#F7F5F1] text-[#554B43]',
  },
};

function formatShortDate(iso: string, language: VerdictLanguage): string {
  const ts = Date.parse(iso || '');
  if (!ts) return '';
  return new Date(ts).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const VerdictCommentsSection: React.FC<VerdictCommentsSectionProps> = ({
  postSlug,
  language,
}) => {
  const [comments, setComments] = useState<VerdictComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [authorName, setAuthorName] = useState('');
  const [tag, setTag] = useState<VerdictCommentTag>('Question');
  const [privateContact, setPrivateContact] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSubmittedNotice(false);
    setErrorMsg(null);
    fetchApprovedVerdictComments(postSlug)
      .then((rows) => {
        if (active) setComments(rows);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [postSlug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittedNotice(false);
    if (!authorName.trim() || body.trim().length < 2) {
      setErrorMsg(
        language === 'vi'
          ? 'Vui lòng nhập tên và nội dung ghi chú của bạn.'
          : 'Please enter your name and your note.'
      );
      return;
    }
    setSubmitting(true);
    try {
      await submitVerdictComment(postSlug, {
        authorName,
        tag,
        body,
        privateContact,
      });
      setAuthorName('');
      setPrivateContact('');
      setBody('');
      setTag('Question');
      setSubmittedNotice(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : language === 'vi'
            ? 'Không thể gửi ghi chú lúc này.'
            : 'Could not submit your note right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isVi = language === 'vi';

  return (
    <section
      className="mt-14 pt-10 border-t border-[#E6DFD3]"
      aria-label={isVi ? 'Bình luận độc giả' : 'Reader Notes'}
    >
      <div className="flex items-baseline justify-between gap-4 mb-6">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#2E1F14] flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-[#C89D44]" />
            <span>{isVi ? 'Trao đổi & Cập nhật từ độc giả' : 'Reader Notes & Local Updates'}</span>
          </h2>
          <p className="mt-1 text-sm text-[#6E737B]">
            {isVi
              ? 'Không chấm điểm sao. Bình luận được Henry Vo duyệt thủ công trước khi hiển thị.'
              : 'No star ratings — just real questions, local updates, and notes. Moderated by Henry Vo before publishing.'}
          </p>
        </div>
        <span className="text-xs font-mono text-[#6E737B] shrink-0">
          {comments.length} {isVi ? 'đã duyệt' : comments.length === 1 ? 'note' : 'notes'}
        </span>
      </div>

      {/* Approved comments thread */}
      {loading ? (
        <div className="space-y-3 mb-8">
          <div className="h-20 rounded-xl bg-white border border-[#EAE4D9] animate-pulse" />
        </div>
      ) : comments.length > 0 ? (
        <div className="space-y-4 mb-9">
          {comments.map((c) => {
            const tagInfo = TAG_LABELS[c.tag] || TAG_LABELS.Note;
            const dateStr = formatShortDate(c.createdAt, language);
            const replyDateStr = c.authorRepliedAt
              ? formatShortDate(c.authorRepliedAt, language)
              : '';
            return (
              <article
                key={c.id}
                className="rounded-xl border border-[#E6DFD3] bg-white p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#2E1F14]">
                      {c.authorName}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium ${tagInfo.style}`}
                    >
                      {isVi ? tagInfo.vi : tagInfo.en}
                    </span>
                  </div>
                  {dateStr && (
                    <time className="text-xs font-mono text-[#6E737B]">{dateStr}</time>
                  )}
                </div>

                <p className="mt-3 text-[15px] text-[#3C332C] leading-relaxed whitespace-pre-line">
                  {c.body}
                </p>

                {/* Indented Henry Vo [AUTHOR] reply */}
                {c.authorReply && c.authorReply.trim() && (
                  <div className="mt-4 ml-3 sm:ml-5 pl-4 border-l-2 border-[#C89D44] bg-[#FAF8F5] rounded-r-lg py-3 pr-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#2E1F14]">
                          Henry Vo
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-[#4A3525] text-[#F4C430] font-mono text-[10px] font-semibold tracking-wider">
                          AUTHOR
                        </span>
                      </div>
                      {replyDateStr && (
                        <time className="text-[11px] font-mono text-[#6E737B]">
                          {replyDateStr}
                        </time>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm text-[#3C332C] leading-relaxed whitespace-pre-line">
                      {c.authorReply}
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-[#6E737B] italic mb-8">
          {isVi
            ? 'Chưa có bình luận nào. Bạn có câu hỏi về bài đánh giá này hoặc cập nhật thực tế tại Đà Nẵng? Hãy để lại ghi chú bên dưới.'
            : 'No comments yet. Have a question about this verdict or a local Da Nang update? Leave a note below.'}
        </p>
      )}

      {/* Lightweight comment form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#E6DFD3] bg-white p-5 sm:p-6 space-y-4"
      >
        <h3 className="font-serif text-lg font-semibold text-[#2E1F14]">
          {isVi ? 'Gửi câu hỏi hoặc cập nhật' : 'Add a Question, Local Update, or Note'}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="verdict-comment-author"
              className="block text-xs font-medium text-[#4A3525] mb-1.5"
            >
              {isVi ? 'Tên hiển thị *' : 'Your name *'}
            </label>
            <input
              id="verdict-comment-author"
              type="text"
              required
              maxLength={80}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder={isVi ? 'VD: Minh Anh' : 'e.g. Alex Nguyen'}
              className="w-full rounded-lg border border-[#DDD5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#2E1F14] focus:border-[#C89D44] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="verdict-comment-tag"
              className="block text-xs font-medium text-[#4A3525] mb-1.5"
            >
              {isVi ? 'Phân loại' : 'Tag'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {VERDICT_COMMENT_TAGS.map((option) => {
                const info = TAG_LABELS[option];
                const selected = tag === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setTag(option)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#4A3525] text-white border-[#4A3525]'
                        : 'bg-[#FAF8F5] text-[#4A3525] border-[#DDD5C7] hover:border-[#C89D44]'
                    }`}
                  >
                    {isVi ? info.vi : info.en}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="verdict-comment-private-contact"
            className="flex items-center gap-1.5 text-xs font-medium text-[#4A3525] mb-1.5"
          >
            <Lock className="w-3.5 h-3.5 text-[#9A7222]" />
            <span>
              {isVi
                ? 'Email hoặc WhatsApp (tùy chọn — giữ kín hoàn toàn)'
                : 'Email or WhatsApp (optional — strictly private)'}
            </span>
          </label>
          <input
            id="verdict-comment-private-contact"
            type="text"
            maxLength={160}
            value={privateContact}
            onChange={(e) => setPrivateContact(e.target.value)}
            placeholder={
              isVi
                ? 'Chỉ Henry Vo nhìn thấy để trả lời riêng, không bao giờ công khai'
                : 'Only visible to Henry Vo in private moderation — never published'
            }
            className="w-full rounded-lg border border-[#DDD5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#2E1F14] focus:border-[#C89D44] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="verdict-comment-body"
            className="block text-xs font-medium text-[#4A3525] mb-1.5"
          >
            {isVi ? 'Nội dung *' : 'Your note *'}
          </label>
          <textarea
            id="verdict-comment-body"
            required
            rows={3}
            maxLength={1500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              isVi
                ? 'Đặt câu hỏi cụ thể hoặc chia sẻ cập nhật thực tế của bạn...'
                : 'Ask a specific question or share a helpful update...'
            }
            className="w-full rounded-lg border border-[#DDD5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#2E1F14] focus:border-[#C89D44] focus:bg-white focus:outline-none"
          />
        </div>

        {errorMsg && <p className="text-xs text-red-700 font-medium">{errorMsg}</p>}

        {submittedNotice && (
          <div className="flex items-start gap-2 rounded-lg border border-[#D8C59B] bg-[#FAF6EC] px-3.5 py-2.5 text-xs text-[#4A3525]">
            <CheckCircle2 className="w-4 h-4 text-[#C89D44] shrink-0 mt-0.5" />
            <span>
              {isVi
                ? 'Cảm ơn bạn! Ghi chú đang ở trạng thái chờ duyệt và sẽ hiển thị sau khi Henry Vo xác nhận.'
                : 'Received — your note is pending moderation and will appear once approved by Henry Vo.'}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-[#6E737B]">
            {isVi
              ? 'Trạng thái mặc định: Chờ duyệt.'
              : 'Status on submit: Pending moderation.'}
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4A3525] text-white text-sm font-medium hover:bg-[#3A291C] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4 text-[#F4C430]" />
            <span>
              {submitting
                ? isVi
                  ? 'Đang gửi...'
                  : 'Submitting...'
                : isVi
                  ? 'Gửi chờ duyệt'
                  : 'Submit Note'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
};
