import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { ContextMenu as ContextMenuPrimitive } from "@base-ui/react/context-menu";
import { cn } from "@/lib/utils";

// A small drop-down menu, on Base UI's Menu: keyboard arrows, Esc, focus back
// to the button and the ARIA roles come from there. ContextMenu is the same
// menu opened with a right-click or a long press on its trigger; both take a
// MenuPopup with MenuItems.

export const Menu = MenuPrimitive.Root;
export const ContextMenu = ContextMenuPrimitive.Root;
export const ContextMenuTrigger = ContextMenuPrimitive.Trigger;

export function MenuTrigger(props) {
  return <MenuPrimitive.Trigger data-slot="menu-trigger" {...props} />;
}

export function MenuPopup({ className, children, align = "end", side, sideOffset = 6, anchor, ...props }) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner className="z-50 outline-none" align={align} side={side} sideOffset={sideOffset} anchor={anchor} collisionPadding={8}>
        <MenuPrimitive.Popup
          data-slot="menu-popup"
          className={cn(
            "min-w-52 origin-(--transform-origin) rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-[0_12px_32px_-8px_var(--shadow-color)] outline-none",
            "transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
            className,
          )}
          {...props}
        >
          {children}
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

const itemClass =
  "flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-3 text-[0.9375rem] text-foreground no-underline outline-none select-none pointer-coarse:min-h-[44px] data-highlighted:bg-accent dark:data-highlighted:bg-white/8 [&_svg]:size-4.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

export function MenuItem({ className, destructive = false, ...props }) {
  return (
    <MenuPrimitive.Item
      data-slot="menu-item"
      className={cn(itemClass, destructive && "text-destructive-foreground [&_svg]:text-destructive-foreground", className)}
      {...props}
    />
  );
}

export function MenuSeparator() {
  return <MenuPrimitive.Separator className="mx-3 my-1.5 h-px bg-border" />;
}
