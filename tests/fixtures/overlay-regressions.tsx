import { createRoot } from "react-dom/client";
import { useRef, useState } from "react";
import { CommandDialog, CommandInput, CommandList } from "@zeron/ui/command";
import { Container, ContainerBody } from "@zeron/ui/container";
import { TooltipBox } from "../../packages/ui/src/components/charts/tooltip/tooltip-box";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@zeron/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@zeron/ui/popover";
import { toast, Toaster } from "@zeron/ui/toast";

function SurfaceExample() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <Container>
      <ContainerBody ref={containerRef}>
        <TooltipBox x={10} y={10} containerRef={containerRef} containerWidth={300} containerHeight={120} visible entrance={false}>
          Chart details
        </TooltipBox>
        <Popover>
          <PopoverTrigger>Show menu</PopoverTrigger>
          <PopoverContent surfaceClassName="menu-background">Menu actions</PopoverContent>
        </Popover>
        <button type="button" onClick={() => setOpen(true)}>Show commands</button>
        <CommandDialog open={open} onOpenChange={setOpen}>
          <CommandInput />
          <CommandList />
        </CommandDialog>
      </ContainerBody>
    </Container>
  );
}

createRoot(document.getElementById("root")!).render(
  <main>
    <SurfaceExample />
    <button type="button" onClick={() => {
      toast("First");
      toast("Second");
      toast("Third", { status: "danger" });
    }}>Notify</button>
    <Toaster duration={0} />
    <Dialog>
      <DialogTrigger>Open outer</DialogTrigger>
      <DialogContent placement="right" onKeyDown={() => {}} onFocus={() => {}}>
        <DialogTitle>Outer</DialogTitle>
        <Popover>
          <PopoverTrigger>Popover trigger</PopoverTrigger>
          <PopoverContent>Popover body</PopoverContent>
        </Popover>
        <Dialog>
          <DialogTrigger>Inner trigger</DialogTrigger>
          <DialogContent>
            <DialogTitle>Inner title</DialogTitle>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  </main>,
);
