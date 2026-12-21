import { Check, ChevronDown } from 'lucide-react'
import { Select as SelectPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Select({ value, onValueChange, options, label, className = '', onBlur = undefined, triggerRef = undefined, disabled = false }) {
  return (
    <SelectPrimitive.Root disabled={disabled} value={value || '__all__'} onValueChange={next => onValueChange(next === '__all__' ? '' : next)}>
      <SelectPrimitive.Trigger
        ref={triggerRef}
        onBlur={onBlur}
        aria-label={label}
        className={cn('flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-sm border-2 border-border bg-card px-3 py-2 text-left text-sm font-bold shadow-hard-sm outline-none hover:bg-primary/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[state=open]:bg-primary', className)}
      >
        <span className="min-w-0 truncate"><SelectPrimitive.Value /></span>
        <SelectPrimitive.Icon><ChevronDown className="size-4 shrink-0" aria-hidden="true" /></SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content position="popper" collisionPadding={8} sideOffset={5} className="z-[80] w-[var(--radix-select-trigger-width)] max-h-[var(--radix-select-content-available-height)] overflow-hidden rounded-sm border-2 border-border bg-card shadow-hard">
          <SelectPrimitive.Viewport className="max-h-64 overflow-y-auto p-1 wrap-anywhere">
            {options.map(option => (
              <SelectPrimitive.Item key={option.value} value={option.value || '__all__'} className="relative flex min-h-10 cursor-pointer items-center rounded-sm py-2 pr-9 pl-3 text-sm font-semibold outline-none data-[highlighted]:bg-secondary data-[state=checked]:bg-primary">
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-3"><Check className="size-4" aria-hidden="true" /></SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
