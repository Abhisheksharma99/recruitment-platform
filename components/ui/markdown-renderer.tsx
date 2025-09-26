"use client"

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from "@/lib/utils"

interface MarkdownRendererProps {
  content: string
  className?: string
  variant?: 'default' | 'compact' | 'chat'
}

// Function to preprocess content and convert URLs to "link" text
function preprocessUrls(content: string): string {
  // Regular expression to match URLs
  const urlRegex = /(https?:\/\/[^\s\)]+)/g;

  // Replace URLs with markdown link format showing "link" as text
  return content.replace(urlRegex, (url) => {
    return `[link](${url})`;
  });
}

export function MarkdownRenderer({
  content,
  className,
  variant = 'default'
}: MarkdownRendererProps) {
  const baseStyles = {
    default: "prose prose-gray max-w-none dark:prose-invert prose-headings:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-code:text-foreground prose-pre:bg-muted prose-pre:text-foreground",
    compact: "prose prose-sm prose-gray max-w-none dark:prose-invert prose-headings:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-p:my-2 prose-headings:my-3 prose-ul:my-2 prose-ol:my-2",
    chat: "prose prose-sm prose-gray max-w-none dark:prose-invert prose-headings:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-p:my-1 prose-headings:my-2 prose-ul:my-1 prose-ol:my-1 prose-li:my-0"
  }

  // Preprocess content to convert URLs to "link" text
  const processedContent = preprocessUrls(content);

  return (
    <div className={cn(baseStyles[variant], className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Custom heading styling
          h1: ({ children, ...props }) => (
            <h1 className="text-2xl font-bold mb-4 text-foreground" {...props}>
              {children}
            </h1>
          ),
          h2: ({ children, ...props }) => (
            <h2 className="text-xl font-semibold mb-3 text-foreground" {...props}>
              {children}
            </h2>
          ),
          h3: ({ children, ...props }) => (
            <h3 className="text-lg font-semibold mb-2 text-foreground" {...props}>
              {children}
            </h3>
          ),
          h4: ({ children, ...props }) => (
            <h4 className="text-base font-semibold mb-2 text-foreground" {...props}>
              {children}
            </h4>
          ),
          // Custom paragraph styling
          p: ({ children, ...props }) => (
            <p className="mb-3 text-foreground leading-relaxed" {...props}>
              {children}
            </p>
          ),
          // Custom list styling
          ul: ({ children, ...props }) => (
            <ul className="list-disc pl-6 mb-3 text-foreground" {...props}>
              {children}
            </ul>
          ),
          ol: ({ children, ...props }) => (
            <ol className="list-decimal pl-6 mb-3 text-foreground" {...props}>
              {children}
            </ol>
          ),
          li: ({ children, ...props }) => (
            <li className="mb-1 text-foreground" {...props}>
              {children}
            </li>
          ),
          // Custom strong/bold styling
          strong: ({ children, ...props }) => (
            <strong className="font-semibold text-foreground" {...props}>
              {children}
            </strong>
          ),
          // Custom code styling
          code: ({ children, className, ...props }) => {
            const isInline = !className?.includes('language-')
            
            if (isInline) {
              return (
                <code 
                  className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-sm border" 
                  {...props}
                >
                  {children}
                </code>
              )
            }
            
            return (
              <code 
                className={cn("font-mono text-sm text-foreground", className)} 
                {...props}
              >
                {children}
              </code>
            )
          },
          // Custom pre/code block styling
          pre: ({ children, ...props }) => (
            <pre 
              className="p-4 rounded-lg bg-muted border text-foreground font-mono text-sm overflow-x-auto mb-4" 
              {...props}
            >
              {children}
            </pre>
          ),
          // Custom blockquote styling
          blockquote: ({ children, ...props }) => (
            <blockquote 
              className="border-l-4 border-primary pl-4 py-2 italic text-muted-foreground bg-muted/50 rounded-r mb-4" 
              {...props}
            >
              {children}
            </blockquote>
          ),
          // Custom table styling
          table: ({ children, ...props }) => (
            <div className="overflow-x-auto mb-4">
              <table className="min-w-full border-collapse border border-border" {...props}>
                {children}
              </table>
            </div>
          ),
          th: ({ children, ...props }) => (
            <th 
              className="border border-border bg-muted px-4 py-2 text-left font-semibold text-foreground" 
              {...props}
            >
              {children}
            </th>
          ),
          td: ({ children, ...props }) => (
            <td className="border border-border px-4 py-2 text-foreground" {...props}>
              {children}
            </td>
          ),
          // Custom link styling with external link handling
          a: ({ children, href, ...props }) => (
            <a
              className="text-primary hover:text-primary/80 underline underline-offset-2"
              href={href}
              target={href?.startsWith('http') ? '_blank' : undefined}
              rel={href?.startsWith('http') ? 'noopener noreferrer' : undefined}
              {...props}
            >
              {children}
            </a>
          ),
          // Custom horizontal rule
          hr: ({ ...props }) => (
            <hr className="my-6 border-border" {...props} />
          ),
        }}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  )
}

// Convenience wrapper for AI chat responses
export function AIChatMarkdown({ content, className }: { content: string, className?: string }) {
  return (
    <MarkdownRenderer 
      content={content} 
      variant="chat" 
      className={className}
    />
  )
}

// Convenience wrapper for AI insights
export function AIInsightsMarkdown({ content, className }: { content: string, className?: string }) {
  return (
    <MarkdownRenderer 
      content={content} 
      variant="compact" 
      className={className}
    />
  )
}