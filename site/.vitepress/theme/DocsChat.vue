<script setup>
import { ref, computed, onUnmounted } from 'vue';
import { withBase } from 'vitepress';
import { documentReply, readChatReply } from './chat-reply.mjs';
import { hashDocuments } from '../../../worker/docs-version.mjs';
import { requestCurrentChat } from './chat-request.mjs';
import ChatMascot from './ChatMascot.vue';
const dialog = ref(null);
const question = ref('');
const answer = ref('');
const ai = ref(false);
const sources = ref([]);
const loading = ref(false);
const remaining = ref(0);
const elapsed = ref(0);
const loadingMessage = ref('관련 문서를 찾고 있어요');
const api = import.meta.env.VITE_CHAT_API_URL || '';
let index; let docsDigest; let timer; let controller; let loadingTimer;
const disabled = computed(() => loading.value || !question.value.trim());
function onQuestionKeydown(event) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  ask();
}
function open() { dialog.value.showModal(); }
function close() { dialog.value.close(); }
function wait(seconds) {
  clearInterval(timer); remaining.value = seconds;
  const until = Date.now() + seconds * 1000;
  timer = setInterval(() => {
    remaining.value = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    if (!remaining.value) clearInterval(timer);
  }, 1000);
}
onUnmounted(() => { clearInterval(timer); clearInterval(loadingTimer); controller?.abort(); });
async function ask() {
  if (disabled.value) return;
  loading.value = true; answer.value = ''; sources.value = []; ai.value = false;
  elapsed.value = 0; loadingMessage.value = '관련 문서를 찾고 있어요';
  loadingTimer = setInterval(() => { elapsed.value += 1; }, 1000);
  try {
    if (!index) {
      const response = await fetch(withBase('/chat-docs.json'));
      if (!response.ok) throw new Error('index');
      const documents = await response.json();
      if (!Array.isArray(documents) || !documents.length) throw new Error('index');
      index = documents;
    }
    const prompt = question.value.trim();
    const local = documentReply(prompt, index);
    answer.value = local.answer;
    sources.value = local.sources;
    if (!api || local.direct || remaining.value > 0) return;
    docsDigest ??= await hashDocuments(index);
    loadingMessage.value = 'AI 답변을 기다리고 있어요';
    controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35000);
    try {
      const response = await requestCurrentChat({ api, docsDigest, question: prompt, signal: controller.signal });
      const reply = await readChatReply(response, local, index);
      answer.value = reply.answer;
      sources.value = reply.sources;
      ai.value = reply.ai;
      wait(reply.wait);
    } finally { clearTimeout(timeout); }
  } catch {
    if (answer.value) wait(10);
    else {
      index = undefined;
      docsDigest = undefined;
      answer.value = '검색할 문서를 불러오지 못했습니다. 경력기술서에서 직접 확인해 주세요.';
      sources.value = [{ title:'경력기술서', url:withBase('/') }];
    }
  }
  finally { loading.value = false; clearInterval(loadingTimer); }
}
</script>

<template>
  <button class="chat-open" aria-label="문서에 질문하기" aria-haspopup="dialog" @click="open">
    <span class="chat-invitation" aria-hidden="true">궁금한 점이 있나요?</span>
    <ChatMascot />
    <span class="chat-caption" aria-hidden="true">문서에 질문하기</span>
  </button>
  <dialog ref="dialog" class="docs-chat" aria-labelledby="chat-title" data-clarity-mask="true">
    <header><div><h2 id="chat-title">경력 문서에 질문하기</h2><p>공개된 프로젝트와 경험을 찾아 답합니다.</p></div><button class="chat-close" aria-label="질문 창 닫기" @click="close">닫기</button></header>
    <form @submit.prevent="ask">
      <label for="chat-question">궁금한 내용</label>
      <textarea id="chat-question" v-model="question" @keydown="onQuestionKeydown" aria-describedby="chat-keyboard-hint" maxlength="500" rows="3" placeholder="총 경력이 궁금해" :disabled="loading" />
      <p id="chat-keyboard-hint" class="chat-note">Enter로 전송, Shift+Enter로 줄바꿈</p>
      <p class="chat-note">AI 답변을 요청하면 질문과 관련 문서 일부가 AI 제공자에게 전송됩니다. 개인정보는 입력하지 마세요.</p>
      <button type="submit" class="chat-submit" :disabled="disabled">{{ loading ? '답변을 찾고 있습니다…' : remaining || !api ? '문서에서 찾기' : '질문하기' }}</button>
      <p v-if="remaining" class="chat-note">지금은 공개 문서에서 바로 찾습니다. {{ remaining }}초 후 AI에 다시 요청할 수 있습니다.</p>
    </form>
    <div v-if="loading" class="chat-loading" role="status" aria-live="polite">
      <span class="chat-spinner" aria-hidden="true"></span>
      <div><strong>{{ loadingMessage }}</strong><p>잠시만 기다려 주세요. <span aria-hidden="true">{{ elapsed }}초 경과</span></p></div>
    </div>
    <section class="chat-result" aria-live="polite" :aria-busy="loading">
      <h3 v-if="answer && sources.length">{{ ai ? 'AI 답변' : '공개 문서에서 찾은 내용' }}</h3>
      <p v-if="answer && (!loading || sources.length)" class="chat-answer">{{ answer }}</p>
      <template v-if="sources.length"><h3>관련 문서</h3><ol><li v-for="(source, i) in sources" :key="source.url"><a :href="source.url">[{{ i + 1 }}] {{ source.title }}</a></li></ol></template>
    </section>
    <p v-if="ai" class="chat-note">AI 답변은 원문과 함께 확인해 주세요.</p>
  </dialog>
</template>

<style scoped>
.chat-open { position: fixed; right: 22px; bottom: max(18px, env(safe-area-inset-bottom)); z-index: 30; display: flex; flex-direction: column; align-items: center; padding: 6px; border: 0; border-radius: 16px; background: transparent; color: var(--vp-c-text-1); cursor: pointer; -webkit-tap-highlight-color: transparent; }
.chat-caption { padding: 5px 10px; border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg); box-shadow: 0 2px 8px #0000000a; font-size: 11px; font-weight: 600; line-height: 1.4; white-space: nowrap; }
.chat-invitation { position: absolute; bottom: calc(100% + 4px); right: 0; padding: 9px 12px; border: 1px solid var(--vp-c-divider); border-radius: 12px 12px 3px 12px; background: var(--vp-c-bg); box-shadow: 0 4px 16px #0000000d; font-size: 12px; white-space: nowrap; opacity: 0; transform: translateY(5px); transition: opacity .18s, transform .18s; pointer-events: none; }
.chat-open:hover .chat-invitation, .chat-open:focus-visible .chat-invitation { opacity: 1; transform: translateY(0); }
.chat-open:hover .chat-caption { border-color: var(--vp-c-brand-1); }
.chat-open:active { transform: translateY(2px); }
@media (prefers-reduced-motion: reduce) { .chat-invitation { transition: none; } }

.docs-chat { margin: auto; width: min(560px, calc(100vw - 32px)); max-height: calc(100dvh - 40px); padding: 24px; border: 1px solid var(--vp-c-divider); border-radius: 16px; background: var(--vp-c-bg); color: var(--vp-c-text-1); overflow-y: auto; box-shadow: 0 16px 60px #0003; }
.docs-chat::backdrop { background: #0007; }
header { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
h2 { font-size: 20px; font-weight: 600; }
header p, .chat-note { color: var(--vp-c-text-2); font-size: 12px; line-height: 1.6; margin-top: 8px; }
.chat-close { align-self: flex-start; white-space: nowrap; padding: 4px 8px; border-radius: 6px; border: 1px solid var(--vp-c-divider); font-size: 12px; }
label { display: block; font-size: 14px; font-weight: 600; margin-bottom: 8px; }
textarea { display: block; width: 100%; padding: 12px; resize: vertical; border: 1px solid var(--vp-c-divider); border-radius: 8px; background: var(--vp-c-bg-alt); font: inherit; font-size: 16px; line-height: 1.6; }
textarea:focus-visible, button:focus-visible, a:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 3px; }
.chat-submit { margin-top: 16px; padding: 10px 16px; width: 100%; background: var(--vp-c-brand-1); color: var(--vp-c-white); border-radius: 8px; font-size: 14px; }
.chat-submit:disabled { opacity: .55; cursor: not-allowed; }
.chat-loading { display: flex; align-items: center; gap: 14px; margin-top: 20px; padding: 16px; border: 1px solid var(--vp-c-divider); border-radius: 10px; background: var(--vp-c-bg-alt); font-size: 14px; }
.chat-loading strong { font-weight: 600; }
.chat-loading p { margin: 4px 0 0; color: var(--vp-c-text-2); font-size: 12px; }
.chat-spinner { flex: 0 0 auto; width: 24px; height: 24px; border: 3px solid var(--vp-c-divider); border-top-color: var(--vp-c-brand-1); border-radius: 50%; animation: chat-spin .8s linear infinite; }
@keyframes chat-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .chat-spinner { animation: none; } }
.chat-result { margin-top: 20px; font-size: 14px; line-height: 1.8; }
.chat-answer { white-space: pre-wrap; overflow-wrap: anywhere; }
h3 { font-weight: 600; margin-top: 16px; }
ol { padding: 0; list-style: none; }
a { color: var(--vp-c-brand-1); text-decoration: underline; }
@media(max-width: 640px) { .chat-open { right: 10px; bottom: max(10px, env(safe-area-inset-bottom)); } .docs-chat { padding: 20px; } }
</style>
