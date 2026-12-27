import { createRoot } from "react-dom/client";
import { CitedAnswer, createCitedAnswerDemoData } from "@zeron/blocks/cited-answer-01";
import { Button } from "@zeron/ui/button";
import { ChatMessage } from "@zeron/ui/chat-message";
import { ChatAssistantMessage, ChatThread, ChatUserMessage } from "@zeron/ui/chat-thread";
import { CitedContent } from "@zeron/ui/cited-content";
import { InlineNotice, InlineNoticeContent } from "@zeron/ui/inline-notice";
import { Markdown } from "@zeron/ui/markdown";

const data = createCitedAnswerDemoData();

createRoot(document.getElementById("root")!).render(
  <>
    <section className="doc-section">
      <div className="doc-prose"><p>Documentation paragraph</p></div>
      <div><p className="doc-prose">Nested documentation</p></div>
      <div><p className="text-body">Embedded preview</p></div>
    </section>
    <ChatMessage from="assistant">
      Review complete
      <div><InlineNotice><InlineNoticeContent>Saved locally</InlineNoticeContent></InlineNotice></div>
    </ChatMessage>
    <ChatMessage from="assistant">Processed {3} tasks</ChatMessage>
    <ChatMessage from="assistant">
      <>Draft <strong>ready for review</strong><Button>Open draft</Button></>
    </ChatMessage>
    <ChatMessage from="assistant"><CitedContent paragraphs={[]} sources={[]} /></ChatMessage>
    <ChatThread composer={null}>
      <ChatUserMessage id="user" text="Question" />
      <ChatAssistantMessage id="plain" text="Plain reply" />
      <ChatAssistantMessage id="children">String children</ChatAssistantMessage>
      <ChatAssistantMessage id="stream" text="Streaming reply" streaming />
      <ChatAssistantMessage id="stopped" text="Partial reply" stopped />
      <ChatAssistantMessage id="error" text="Interrupted reply" error="Connection lost" />
      <ChatAssistantMessage id="interpolated">Reviewed {2} drafts</ChatAssistantMessage>
      <ChatAssistantMessage id="formatted" stopped>
        <>Keep <em>this phrase</em> intact</>
      </ChatAssistantMessage>
      <ChatAssistantMessage id="custom">
        <span className="text-label">Action label</span>
        <Button>Action</Button>
        <Markdown text={"| Name |\n| --- |\n| Value |"} />
      </ChatAssistantMessage>
    </ChatThread>
    <div id="standalone"><CitedContent {...data} /></div>
    <ChatMessage from="assistant"><CitedContent {...data} /></ChatMessage>
    <CitedAnswer data={data} />
  </>
);
