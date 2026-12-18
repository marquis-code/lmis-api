import type { Sex } from '@lims/shared';

export interface PatientDuplicateCandidate {
  id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  sex: Sex;
  dateOfBirth: string | null;
  age: number | null;
  phone: string | null;
  nationalId: string | null;
  score: number;
  reasons: string[];
}

export interface PatientDuplicateInput {
  mrn?: string;
  firstName?: string;
  lastName?: string;
  sex?: Sex;
  dateOfBirth?: string;
  phone?: string;
  nationalId?: string;
}

function digits(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

function samePhone(left: string | null | undefined, right: string | null | undefined): boolean {
  const a = digits(left);
  const b = digits(right);
  if (a.length < 7 || b.length < 7) return false;
  return a.slice(-10) === b.slice(-10) || a.slice(-9) === b.slice(-9);
}

function sameDate(left: string | null | undefined, right: string | null | undefined): boolean {
  return Boolean(left && right && left.slice(0, 10) === right.slice(0, 10));
}

/**
 * Deterministic, explainable duplicate scoring. No automatic merge is ever performed.
 * Callers use this only to present likely matches to a human.
 */
export function scoreDuplicate(
  input: PatientDuplicateInput,
  candidate: {
    mrn: string;
    firstName: string;
    lastName: string;
    sex: Sex;
    dateOfBirth: string | null;
    phone: string | null;
    nationalId: string | null;
  },
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  const inputMrn = input.mrn?.trim().toUpperCase();
  if (inputMrn && inputMrn === candidate.mrn.toUpperCase()) {
    score += 100;
    reasons.push('MRN matches');
  }
  const inputNationalId = input.nationalId?.trim();
  if (inputNationalId && inputNationalId === candidate.nationalId) {
    score += 100;
    reasons.push('National ID matches');
  }
  if (samePhone(input.phone, candidate.phone)) {
    score += 80;
    reasons.push('Phone number matches');
  }
  const lastNameMatch =
    Boolean(input.lastName?.trim()) &&
    input.lastName!.trim().toLowerCase() === candidate.lastName.trim().toLowerCase();
  const firstNameMatch =
    Boolean(input.firstName?.trim()) &&
    input.firstName!.trim().toLowerCase() === candidate.firstName.trim().toLowerCase();
  const dobMatch = sameDate(input.dateOfBirth, candidate.dateOfBirth);
  const sexMatch = Boolean(input.sex && input.sex === candidate.sex);
  if (lastNameMatch && dobMatch && sexMatch) {
    score += 75;
    reasons.push('Last name, date of birth and sex match');
  } else if (firstNameMatch && lastNameMatch && dobMatch) {
    score += 65;
    reasons.push('Full name and date of birth match');
  } else if (lastNameMatch && firstNameMatch) {
    score += 45;
    reasons.push('Full name matches');
  } else if (lastNameMatch) {
    score += 15;
    reasons.push('Last name matches');
  }
  if (dobMatch && !lastNameMatch) {
    score += 10;
    reasons.push('Date of birth matches');
  }
  return { score: Math.min(score, 150), reasons };
}
