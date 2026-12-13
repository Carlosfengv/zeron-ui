import { useState } from "react";
import { MotionConfig } from "motion/react";
import { createRoot } from "react-dom/client";
import { Command, CommandInput, CommandList } from "@zeron/ui/command";
import { Dropdown, DropdownContent, DropdownMenu, DropdownTrigger } from "@zeron/ui/dropdown";
import { MenuItem } from "@zeron/ui/menu-item";
import { Popover, PopoverTrigger, PopoverContent, PopoverTitle } from "@zeron/ui/popover";
import { SidebarAccountMenu } from "@zeron/ui/sidebar-account-menu";
import { PortalContainerProvider } from "@zeron/ui/system/portal-container-context";
import { Tooltip } from "@zeron/ui/tooltip";

function Fixture() {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [changes, setChanges] = useState(0);
  const [reversed, setReversed] = useState(false);
  const [theme, setTheme] = useState("day");
  return (
    <>
      <div id="portal-host" ref={setHost} />
      {host && <PortalContainerProvider value={host}>
        <main style={{ padding: 16, width: 280 }}>
          <Tooltip content="Flipped tip" side="top" delayDuration={0}>
            <button type="button" style={{ position: "fixed", top: 2, right: 64 }}>Tip</button>
          </Tooltip>
          <button type="button">Before panel</button>
          <Dropdown aria-label="Inline" checkedIndex={0}>
            <MenuItem label="Locked" disabled />
            <MenuItem label="Start" />
            <MenuItem label="Middle" disabled />
            <MenuItem label="Finish" />
          </Dropdown>
          <button type="button">After panel</button>
          <DropdownMenu>
            <DropdownTrigger style={{ position: "fixed", bottom: 4, left: 60 }}>Options</DropdownTrigger>
            <DropdownContent side="bottom" align="start" checkedIndex={3}>
              <MenuItem label="Disabled" disabled />
              <MenuItem label="First" onSelect={() => setChanges(count => count + 1)} />
              <MenuItem label="Skipped" checked={false} disabled />
              <MenuItem label="Second" checked onSelect={() => setChanges(count => count + 1)} />
              <MenuItem label="Blocked" disabled />
            </DropdownContent>
          </DropdownMenu>
          <output aria-label="Changes">{changes}</output>
          <Popover liquid>
            <PopoverTrigger style={{ position: "fixed", bottom: 4, right: 50 }}>Details</PopoverTrigger>
            <PopoverContent side="bottom"><PopoverTitle>More details</PopoverTitle><button type="button">Child</button></PopoverContent>
          </Popover>
          <SidebarAccountMenu primary="Workspace" description="Settings" menuSide="right"
            sections={[{ items: [{ id: "theme", label: "Theme", submenu: {
              value: theme, onValueChange: setTheme,
              options: [{ label: "Day", value: "day" }, { label: "Night", value: "night" }],
            } }] }]} />
          <Command className="h-auto"><CommandInput placeholder="Find command" /><CommandList /></Command>
          <MotionConfig reducedMotion="always">
            <button onClick={() => setReversed(value => !value)}>Reorder</button>
            <Dropdown aria-label="Reordered" checkedIndex={4}>
              {(reversed ? [5, 4] : [4, 5]).map(index =>
                <MenuItem key={index} index={index} label={`Row ${index}`} />)}
            </Dropdown>
          </MotionConfig>
        </main>
      </PortalContainerProvider>}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Fixture />);
