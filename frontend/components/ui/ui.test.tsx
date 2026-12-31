import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Alert, AlertAction, AlertDescription, AlertTitle } from './alert';
import { Button } from './button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './card';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from './field';
import { Input } from './input';
import { Label } from './label';
import { Separator } from './separator';
import { Spinner } from './spinner';
import { Textarea } from './textarea';

describe('UI components', () => {
  it('renders Button variants and Input', () => {
    const button = renderToStaticMarkup(
      <Button variant="outline" size="sm" type="button">
        Save
      </Button>,
    );
    const input = renderToStaticMarkup(
      <Input id="name" name="name" defaultValue="Ada" aria-label="Name" />,
    );

    expect(button).toContain('Save');
    expect(input).toContain('value="Ada"');
  });

  it('renders Card parts', () => {
    const html = renderToStaticMarkup(
      <Card size="sm">
        <CardHeader>
          <CardTitle>Title</CardTitle>
          <CardDescription>Description</CardDescription>
          <CardAction>Action</CardAction>
        </CardHeader>
        <CardContent>Content</CardContent>
        <CardFooter>Footer</CardFooter>
      </Card>,
    );

    expect(html).toContain('Title');
    expect(html).toContain('Content');
    expect(html).toContain('Footer');
  });

  it('renders Alert parts', () => {
    const html = renderToStaticMarkup(
      <Alert variant="destructive">
        <AlertTitle>Alert title</AlertTitle>
        <AlertDescription>Alert description</AlertDescription>
        <AlertAction>Alert action</AlertAction>
      </Alert>,
    );

    expect(html).toContain('Alert title');
    expect(html).toContain('Alert description');
  });

  it('renders Label, Separator, Spinner and Textarea', () => {
    const label = renderToStaticMarkup(<Label htmlFor="email">Email</Label>);
    const separator = renderToStaticMarkup(<Separator orientation="vertical" />);
    const spinner = renderToStaticMarkup(<Spinner />);
    const textarea = renderToStaticMarkup(
      <Textarea id="notes" name="notes" aria-label="Notes" defaultValue="Details" />,
    );

    expect(label).toContain('for="email"');
    expect(separator).toContain('data-vertical');
    expect(spinner).toContain('Loading');
    expect(textarea).toContain('Details');
  });

  it('renders the Field components', () => {
    const html = renderToStaticMarkup(
      <FieldSet>
        <FieldLegend variant="label">Legend</FieldLegend>
        <FieldGroup>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>Title</FieldTitle>
              <FieldDescription>Description</FieldDescription>
            </FieldContent>
          </Field>
          <FieldSeparator>Or</FieldSeparator>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <FieldError>Custom error</FieldError>
          <FieldError errors={[{ message: 'First' }, { message: 'Second' }]} />
        </FieldGroup>
      </FieldSet>,
    );

    expect(html).toContain('Legend');
    expect(html).toContain('Description');
    expect(html).toContain('Custom error');
    expect(html).toContain('First');
    expect(html).toContain('Second');
  });

  it('renders a single FieldError message and hides empty errors', () => {
    const single = renderToStaticMarkup(
      <FieldError errors={[{ message: 'Only error' }, { message: 'Only error' }]} />,
    );
    const empty = renderToStaticMarkup(<FieldError errors={[]} />);

    expect(single).toContain('Only error');
    expect(empty).toBe('');
  });
});
