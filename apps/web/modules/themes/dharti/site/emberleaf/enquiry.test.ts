import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLANT_EMAIL,
  WHATSAPP_PHONE,
  buildEnquiryDraft,
  isValidPhoneOrEmail,
  validateEnquiryForm,
} from './enquiry';

test('rejects invalid contact strings like "not-a-contact"', () => {
  assert.equal(isValidPhoneOrEmail('not-a-contact'), false);
  assert.equal(isValidPhoneOrEmail('12345'), false);
  assert.equal(isValidPhoneOrEmail('foo@bar'), false);
  assert.equal(isValidPhoneOrEmail(''), false);
  assert.equal(isValidPhoneOrEmail('abc 9876543210'), false);
});

test('accepts valid Indian and international phone numbers and email addresses', () => {
  assert.equal(isValidPhoneOrEmail('+91 98765 43210'), true);
  assert.equal(isValidPhoneOrEmail('9876543210'), true);
  assert.equal(isValidPhoneOrEmail('02825-226406'), true);
  assert.equal(isValidPhoneOrEmail('buyer@example.co.in'), true);
  assert.equal(isValidPhoneOrEmail(PLANT_EMAIL), true);
});

test('validateEnquiryForm returns clear field-level errors', () => {
  const empty = validateEnquiryForm('', '');
  assert.ok(empty.name);
  assert.ok(empty.contact);

  const badContact = validateEnquiryForm('Ramesh Patel', 'not-a-contact');
  assert.equal(badContact.name, undefined);
  assert.ok(badContact.contact);

  const valid = validateEnquiryForm('Ramesh Patel', '+91 98765 43210');
  assert.equal(valid.name, undefined);
  assert.equal(valid.contact, undefined);
});

test('buildEnquiryDraft builds honest WhatsApp and mailto draft URLs with user details', () => {
  const draft = buildEnquiryDraft(
    'Ramesh Patel',
    '+91 98765 43210',
    'Bulk & Trade',
    '15 L tin, 20 units, Rajkot'
  );
  assert.equal(draft.name, 'Ramesh Patel');
  assert.equal(draft.contact, '+91 98765 43210');
  assert.equal(draft.category, 'Bulk & Trade');
  assert.ok(draft.whatsappHref.startsWith(`https://wa.me/${WHATSAPP_PHONE}?text=`));
  assert.ok(decodeURIComponent(draft.whatsappHref).includes('Ramesh Patel'));
  assert.ok(decodeURIComponent(draft.whatsappHref).includes('15 L tin, 20 units, Rajkot'));
  assert.ok(draft.emailHref.startsWith(`mailto:${PLANT_EMAIL}?subject=`));
  assert.ok(decodeURIComponent(draft.emailHref).includes('Bulk & Trade'));
});
