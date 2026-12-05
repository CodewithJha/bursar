import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import type { z } from 'zod';
import { copy } from '../copy/en';
import { ApiError } from './api';
import { errorText } from './errors';

export type FieldErrors = Record<string, string>;
type Values = Record<string, string>;

const messages: Record<string, string> = copy.form.invalid;

/** Maps schema field names to the copy shown under each field. */
export function fieldErrors(fields: readonly string[]): FieldErrors {
  return Object.fromEntries(
    fields.filter(Boolean).map((field) => [field, messages[field] ?? copy.form.invalidGeneric]),
  );
}

type Validation<S extends z.ZodType> =
  { ok: true; data: z.output<S> } | { ok: false; errors: FieldErrors };

/** Runs the shared contract schema the backend also uses, so both sides agree. */
export function validate<S extends z.ZodType>(schema: S, input: unknown): Validation<S> {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    errors: fieldErrors(result.error.issues.map((issue) => String(issue.path[0] ?? ''))),
  };
}

/** Drops blank strings so optional contract fields are omitted rather than empty. */
export function omitBlank<T extends Record<string, unknown>>(input: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => typeof value !== 'string' || value.trim() !== ''),
  ) as Partial<T>;
}

type Options<V extends Values, S extends z.ZodType, R> = {
  initial: V;
  schema: S;
  /** Turns the typed strings into the schema's input; field names equal schema keys. */
  toInput: (values: V) => unknown;
  save: (data: z.output<S>) => Promise<R>;
  onSaved: (result: R) => void;
};

type Control = ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;

export type FormState<V extends Values> = {
  ref: RefObject<HTMLFormElement | null>;
  values: V;
  errors: FieldErrors;
  formError: string | null;
  submitting: boolean;
  /** Props for a controlled input; `name` is the schema key. */
  input: (name: keyof V & string) => {
    name: string;
    value: string | undefined;
    onChange: (event: Control) => void;
  };
  onSubmit: (event: SyntheticEvent) => Promise<void>;
};

export function useForm<V extends Values, S extends z.ZodType, R>(
  options: Options<V, S, R>,
): FormState<V> {
  const [values, setValues] = useState(options.initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const input: FormState<V>['input'] = (name) => ({
    name,
    value: values[name],
    onChange: (event: Control) => {
      setValues((previous) => ({ ...previous, [name]: event.target.value }));
    },
  });

  const onSubmit = async (event: SyntheticEvent): Promise<void> => {
    event.preventDefault();
    setFormError(null);
    const result = validate(options.schema, options.toInput(values));
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      options.onSaved(await options.save(result.data));
    } catch (error) {
      if (error instanceof ApiError) setErrors(fieldErrors(error.fields));
      setFormError(errorText(error));
    } finally {
      setSubmitting(false);
    }
  };

  return { ref, values, errors, formError, submitting, input, onSubmit };
}
