"use client";;
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

export const buttonVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-transparent font-semibold text-[0.9375rem] no-underline outline-none transition-[background-color,scale] duration-150 active:scale-97 motion-reduce:transition-none motion-reduce:active:scale-100 pointer-coarse:after:absolute pointer-coarse:after:top-1/2 pointer-coarse:after:left-1/2 pointer-coarse:after:-translate-1/2 pointer-coarse:after:size-full pointer-coarse:after:min-h-[44px] pointer-coarse:after:min-w-[44px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 data-loading:select-none data-loading:text-transparent [&_svg:not([class*='size-'])]:size-5 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      size: {
        default: "h-10 px-4.5",
        icon: "size-9",
        "icon-lg": "size-10",
        "icon-sm": "size-8 [&_svg:not([class*='size-'])]:size-4.5",
        "icon-xl": "size-11",
        lg: "h-12 px-6 text-base",
        sm: "h-8 px-3.5 text-sm [&_svg:not([class*='size-'])]:size-4",
        xs: "h-7 gap-1 px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
      },
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/88 *:data-[slot=button-loading-indicator]:text-primary-foreground",
        destructive: "bg-destructive text-white hover:bg-destructive/90 *:data-[slot=button-loading-indicator]:text-white",
        "destructive-outline":
          "border-destructive-foreground/40 bg-transparent text-destructive-foreground hover:bg-destructive/8 *:data-[slot=button-loading-indicator]:text-foreground",
        ghost: "bg-transparent text-foreground hover:bg-foreground/7 data-popup-open:bg-foreground/7 *:data-[slot=button-loading-indicator]:text-foreground",
        link: "text-foreground underline-offset-4 hover:underline *:data-[slot=button-loading-indicator]:text-foreground",
        outline: "border-input bg-transparent text-foreground hover:bg-foreground/5 *:data-[slot=button-loading-indicator]:text-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/75 *:data-[slot=button-loading-indicator]:text-secondary-foreground",
      },
    },
  },
);

export function Button(
  {
    className,
    variant,
    size,
    render,
    children,
    loading = false,
    disabled: disabledProp,
    ...props
  }
) {
  const isDisabled = Boolean(loading || disabledProp);
  const typeValue =
    render ? undefined : "button";

  const defaultProps = {
    children: (
      <>
        {children}
        {loading && (
          <Spinner
            className="pointer-events-none absolute"
            data-slot="button-loading-indicator"
          />
        )}
      </>
    ),
    className: cn(buttonVariants({ className, size, variant })),
    "aria-disabled": loading || undefined,
    "data-loading": loading ? "" : undefined,
    "data-slot": "button",
    disabled: isDisabled,
    type: typeValue,
  };

  return useRender({
    defaultTagName: "button",
    props: mergeProps(defaultProps, props),
    render,
  });
}
