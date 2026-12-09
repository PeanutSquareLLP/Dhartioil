"use client";

import { CalendarIcon } from "lucide-react";
import {
  Button as AriaButton,
  DatePicker as AriaDatePicker,
  type DatePickerProps as AriaDatePickerProps,
  DateRangePicker as AriaDateRangePicker,
  type DateRangePickerProps as AriaDateRangePickerProps,
  type DateValue as AriaDateValue,
  Dialog as AriaDialog,
  type DialogProps as AriaDialogProps,
  Popover as AriaPopover,
  type PopoverProps as AriaPopoverProps,
  type ValidationResult as AriaValidationResult,
  composeRenderProps,
  Text,
} from "react-aria-components";

import { buttonVariants } from "@/components/ui/button";
import {
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarHeading,
  RangeCalendar,
} from "@/components/ui/calendar";
import { DateInput } from "@/components/ui/datefield";
import { FieldError, FieldGroup, Label } from "@/components/ui/field";
import { cn } from "@/lib/utils";

const DatePicker = AriaDatePicker;

const DateRangePicker = AriaDateRangePicker;

const DatePickerContent = ({
  className,
  popoverClassName,
  ...props
}: AriaDialogProps & { popoverClassName?: AriaPopoverProps["className"] }) => (
  <AriaPopover
    className={composeRenderProps(popoverClassName, (className) =>
      cn(
        "z-[110] w-auto rounded-md border border-border bg-white p-3 text-foreground shadow-md outline-none dark:bg-zinc-950",
        "data-[entering]:animate-in data-[exiting]:animate-out data-[entering]:fade-in-0 data-[exiting]:fade-out-0 data-[entering]:zoom-in-95 data-[exiting]:zoom-out-95",
        className,
      ),
    )}
  >
    <AriaDialog
      className={cn("flex w-full flex-col space-y-4 outline-none sm:flex-row sm:space-x-4 sm:space-y-0", className)}
      {...props}
    />
  </AriaPopover>
);

interface JollyDatePickerProps<T extends AriaDateValue> extends AriaDatePickerProps<T> {
  label?: string;
  description?: string;
  errorMessage?: string | ((validation: AriaValidationResult) => string);
}

function JollyDatePicker<T extends AriaDateValue>({
  label,
  description,
  errorMessage,
  className,
  ...props
}: JollyDatePickerProps<T>) {
  return (
    <DatePicker className={composeRenderProps(className, (className) => cn("group flex flex-col gap-2", className))} {...props}>
      {label ? <Label>{label}</Label> : null}
      <FieldGroup>
        <DateInput className="flex-1" variant="ghost" />
        <AriaButton className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "mr-1 size-6 data-[focus-visible]:ring-offset-0")}>
          <CalendarIcon aria-hidden className="size-4" />
        </AriaButton>
      </FieldGroup>
      {description ? (
        <Text className="text-sm text-muted-foreground" slot="description">
          {description}
        </Text>
      ) : null}
      <FieldError>{errorMessage}</FieldError>
      <DatePickerContent>
        <Calendar>
          <CalendarHeading />
          <CalendarGrid>
            <CalendarGridHeader>{(day) => <CalendarHeaderCell>{day}</CalendarHeaderCell>}</CalendarGridHeader>
            <CalendarGridBody>{(date) => <CalendarCell date={date} />}</CalendarGridBody>
          </CalendarGrid>
        </Calendar>
      </DatePickerContent>
    </DatePicker>
  );
}

interface JollyDateRangePickerProps<T extends AriaDateValue> extends AriaDateRangePickerProps<T> {
  label?: string;
  description?: string;
  errorMessage?: string | ((validation: AriaValidationResult) => string);
}

function JollyDateRangePicker<T extends AriaDateValue>({
  label,
  description,
  errorMessage,
  className,
  ...props
}: JollyDateRangePickerProps<T>) {
  return (
    <DateRangePicker
      className={composeRenderProps(className, (className) => cn("group flex flex-col gap-2", className))}
      {...props}
    >
      {label ? <Label>{label}</Label> : null}
      <FieldGroup className="w-fit gap-1 px-2">
        <DateInput variant="ghost" slot="start" />
        <span aria-hidden className="text-sm text-muted-foreground">
          –
        </span>
        <DateInput variant="ghost" slot="end" />
        <AriaButton className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-6 shrink-0 data-[focus-visible]:ring-offset-0")}>
          <CalendarIcon aria-hidden className="size-4" />
        </AriaButton>
      </FieldGroup>
      {description ? (
        <Text className="text-sm text-muted-foreground" slot="description">
          {description}
        </Text>
      ) : null}
      <FieldError>{errorMessage}</FieldError>
      <DatePickerContent>
        <RangeCalendar visibleDuration={{ months: 2 }}>
          <CalendarHeading />
          <div className="flex flex-col gap-4 sm:flex-row">
            <CalendarGrid>
              <CalendarGridHeader>{(day) => <CalendarHeaderCell>{day}</CalendarHeaderCell>}</CalendarGridHeader>
              <CalendarGridBody>{(date) => <CalendarCell date={date} />}</CalendarGridBody>
            </CalendarGrid>
            <CalendarGrid offset={{ months: 1 }}>
              <CalendarGridHeader>{(day) => <CalendarHeaderCell>{day}</CalendarHeaderCell>}</CalendarGridHeader>
              <CalendarGridBody>{(date) => <CalendarCell date={date} />}</CalendarGridBody>
            </CalendarGrid>
          </div>
        </RangeCalendar>
      </DatePickerContent>
    </DateRangePicker>
  );
}

export { DatePicker, DatePickerContent, DateRangePicker, JollyDatePicker, JollyDateRangePicker };
export type { JollyDatePickerProps, JollyDateRangePickerProps };
