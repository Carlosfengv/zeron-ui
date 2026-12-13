import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ChatAssistantMessage, ChatThread, ChatUserMessage } from "@zeron/ui/chat-thread";
import { Markdown } from "@zeron/ui/markdown";

function ChatRegressions() {
  const [count, setCount] = useState(0);
  const [older, setOlder] = useState(false);
  const source = ["~~~txt", "const answer = 42", "~~~", "", `Reply **${count}**`].join("\n");
  return (
    <main style={{ width: 600 }}>
      <button type="button" onClick={() => setCount(value => value + 1)}>Append</button>
      <ChatThread style={{ height: 300 }} composer={null} hasOlder onLoadOlder={() => setOlder(true)}>
        {older && <ChatUserMessage key="older" id="older" text="Previous turn" />}
        <ChatUserMessage key="q" id="q" text="First question" />
        <ChatAssistantMessage key="a" id="a" text={`Reply ${count}`} streaming>
          {Array.from({ length: 18 + count }, (_, i) => <p key={i} style={{ height: 32 }}>Line {i}</p>)}
        </ChatAssistantMessage>
      </ChatThread>
      <Markdown text={source} streaming codeMessages={{ copy: "Copy snippet" }} components={{ em: "em" }} />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<ChatRegressions />);
