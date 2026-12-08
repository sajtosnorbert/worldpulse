import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChannelConfigField } from '@/core/models/alert.models';
import { SchemaChannelFormComponent } from './schema-channel-form.component';

describe('SchemaChannelFormComponent', () => {
  let fixture: ComponentFixture<SchemaChannelFormComponent>;

  const mockSchema: ChannelConfigField[] = [
    {
      key: 'phoneNumber',
      label: 'SMS Phone Number',
      type: 'text',
      required: true,
      placeholder: '+36301234567',
      helpText: 'E.164 format required',
    },
    {
      key: 'deliveryMode',
      label: 'Mode',
      type: 'select',
      required: true,
      defaultValue: 'sandbox',
      options: [
        { label: 'Sandbox', value: 'sandbox' },
        { label: 'Live', value: 'live' },
      ],
    },
    {
      key: 'urgentOnly',
      label: 'Critical Events Only',
      type: 'boolean',
      required: false,
      defaultValue: true,
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SchemaChannelFormComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SchemaChannelFormComponent);
    fixture.componentRef.setInput('schema', mockSchema);
    fixture.componentRef.setInput('value', { deliveryMode: 'sandbox', urgentOnly: true });
    fixture.componentRef.setInput('errors', {});
    fixture.detectChanges();
  });

  it('dynamically renders inputs for an arbitrary future channel schema (e.g., SMS)', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('#ch-field-phoneNumber')).toBeTruthy();
    expect(el.querySelector('#ch-field-deliveryMode')).toBeTruthy();
    expect(el.querySelector('#ch-field-urgentOnly')).toBeTruthy();
    expect(el.textContent).toContain('SMS Phone Number');
    expect(el.textContent).toContain('E.164 format required');
  });

  it('displays server validation error and sets aria-invalid="true" on invalid fields', () => {
    fixture.componentRef.setInput('errors', {
      phoneNumber: 'Invalid E.164 phone number.',
    });
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const input = el.querySelector('#ch-field-phoneNumber') as HTMLInputElement;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(el.textContent).toContain('Invalid E.164 phone number.');
  });

  it('emits updated config object when user types into a dynamically generated field', () => {
    const spy = jasmine.createSpy('valueChange');
    fixture.componentInstance.valueChange.subscribe(spy);

    const input = fixture.nativeElement.querySelector('#ch-field-phoneNumber') as HTMLInputElement;
    input.value = '+36309998877';
    input.dispatchEvent(new Event('input'));

    expect(spy).toHaveBeenCalledWith(
      jasmine.objectContaining({
        phoneNumber: '+36309998877',
        deliveryMode: 'sandbox',
      }),
    );
  });
});
