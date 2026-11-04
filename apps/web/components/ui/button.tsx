import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Button styles. Use `buttonVariants` directly to style a <Link> or <a> as a button:
 *   <Link href="/contact" className={buttonVariants({ size: "sm" })}>Book</Link>
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-rose text-white shadow-sm hover:bg-rose-hover",
        outline: "border border-rose bg-white text-rose hover:bg-blush",
        link: "text-rose font-bold hover:underline",
      },
      // Padding lives in compoundVariants so link-style buttons get none
      size: {
        sm: "",
        md: "",
      },
    },
    compoundVariants: [
      { variant: ["primary", "outline"], size: "sm", className: "px-5 py-2" },
      { variant: ["primary", "outline"], size: "md", className: "px-7 py-3.5" },
    ],
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
