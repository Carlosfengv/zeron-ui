"use client";

import { Command as CommandPrimitive } from "cmdk";
import type * as React from "react";
import { createIconSlot } from "#system/icon-context";
import { cn } from "#system/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./dialog";

const SearchIcon = createIconSlot("search");

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn(
        "concentric-xl flex h-full w-full flex-col overflow-hidden rounded-xl bg-surface-floating text-fg-default",
        className,
      )}
      {...props}
    />
  );
}

function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  ...props
}: React.ComponentProps<typeof Dialog> & { title?: string; description?: string }) {
  return (
    <Dialog {...props}>
      <DialogContent size="lg" className="overflow-hidden p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Command className="bg-transparent **:data-[slot=command-input-wrapper]:h-11 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-fg-muted [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:size-4 [&_[cmdk-item]]:px-2.5 [&_[cmdk-item]]:py-2 [&_[cmdk-item]_svg]:size-4">
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  );
}

export type CommandInputProps = React.ComponentProps<typeof CommandPrimitive.Input>;

function CommandInput({ asChild, className, children, ...props }: CommandInputProps) {
  if (asChild) {
    return (
      <CommandPrimitive.Input asChild className={className} {...props}>
        {children}
      </CommandPrimitive.Input>
    );
  }

  return (
    <div data-slot="command-input-wrapper" className="flex h-control-lg items-center gap-2 border-b-hairline border-border px-3">
      <SearchIcon className="size-4 shrink-0 text-fg-subtle" />
      <CommandPrimitive.Input
        data-slot="command-input"
        className={cn(
          "flex h-full w-full rounded-md bg-transparent py-2.5 text-body outline-hidden placeholder:text-fg-subtle disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        {...props}
      />
    </div>
  );
}

function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
  return <CommandPrimitive.List data-slot="command-list" className={cn("max-h-[300px] scroll-py-1 overflow-y-auto overflow-x-hidden", className)} {...props} />;
}

function CommandEmpty({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty data-slot="command-empty" className={cn("py-6 text-center text-body", className)} {...props} />;
}

function CommandLoading({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Loading>) {
  return <CommandPrimitive.Loading data-slot="command-loading" className={cn("px-2 py-3 text-body text-fg-muted", className)} {...props} />;
}

function CommandGroup({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return <CommandPrimitive.Group data-slot="command-group" className={cn("overflow-hidden p-1 text-fg-default [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-fg-muted [&_[cmdk-group-heading]]:text-label", className)} {...props} />;
}

function CommandSeparator({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Separator>) {
  return <CommandPrimitive.Separator data-slot="command-separator" className={cn("-mx-1 h-px bg-border", className)} {...props} />;
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return <CommandPrimitive.Item data-slot="command-item" className={cn("relative flex cursor-default select-none items-center gap-2 rounded-concentric px-2 py-1.5 text-ui outline-hidden data-[disabled=true]:pointer-events-none data-[selected=true]:bg-selection data-[selected=true]:text-fg-default data-[disabled=true]:opacity-50 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-fg-muted [&_svg]:pointer-events-none [&_svg]:shrink-0", className)} {...props} />;
}

function CommandShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="command-shortcut" className={cn("ml-auto text-fg-muted text-label", className)} {...props} />;
}

Command.displayName = "Command";
CommandDialog.displayName = "CommandDialog";
CommandEmpty.displayName = "CommandEmpty";
CommandGroup.displayName = "CommandGroup";
CommandInput.displayName = "CommandInput";
CommandItem.displayName = "CommandItem";
CommandList.displayName = "CommandList";
CommandLoading.displayName = "CommandLoading";
CommandSeparator.displayName = "CommandSeparator";
CommandShortcut.displayName = "CommandShortcut";

export type CommandProps = React.ComponentProps<typeof Command>;
export type CommandDialogProps = React.ComponentProps<typeof CommandDialog>;
export type CommandEmptyProps = React.ComponentProps<typeof CommandEmpty>;
export type CommandGroupProps = React.ComponentProps<typeof CommandGroup>;
export type CommandItemProps = React.ComponentProps<typeof CommandItem>;
export type CommandListProps = React.ComponentProps<typeof CommandList>;
export type CommandLoadingProps = React.ComponentProps<typeof CommandLoading>;
export type CommandSeparatorProps = React.ComponentProps<typeof CommandSeparator>;
export type CommandShortcutProps = React.ComponentProps<typeof CommandShortcut>;

export {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
  CommandSeparator,
  CommandShortcut,
};
