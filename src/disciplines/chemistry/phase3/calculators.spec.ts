import { ldlFriedewald, anionGap, egfrCkdEpi2021, correctedCalcium, agRatio, osmolality, creatinineClearance } from './calculator-functions';

describe('chemistry calculators', () => {
  it('calculates Friedewald LDL in mmol/L and mg/dL', () => {
    expect(ldlFriedewald({ totalCholesterol: 5.2, hdl: 1.2, triglycerides: 1.1 })?.value).toBe(3.5);
    expect(ldlFriedewald({ totalCholesterol: 200, hdl: 50, triglycerides: 150, unit: 'mg/dL' })?.value).toBe(120);
    expect(ldlFriedewald({ totalCholesterol: 5.2, hdl: 1.2, triglycerides: 5 })).toBeNull();
  });

  it('calculates the anion gap', () => {
    expect(anionGap({ sodium: 140, chloride: 100, bicarbonate: 24 })?.value).toBe(16);
  });

  it('calculates race-free CKD-EPI 2021 eGFR', () => {
    const result = egfrCkdEpi2021({ creatinine: 1.0, age: 60, sex: 'MALE' })?.value ?? 0;
    expect(result).toBeGreaterThan(85);
    expect(result).toBeLessThan(100);
  });

  it('corrects calcium for albumin', () => {
    expect(correctedCalcium({ calcium: 2.1, albumin: 30 })?.value).toBe(2.3);
    expect(correctedCalcium({ calcium: 8.4, albumin: 3, unit: 'mg/dL' })?.value).toBe(9.2);
  });

  it('calculates A/G ratio, osmolality and creatinine clearance', () => {
    expect(agRatio({ albumin: 4, globulin: 2 })?.value).toBe(2);
    expect(osmolality({ sodium: 140, glucose: 5, urea: 5 })?.value).toBe(290);
    expect(creatinineClearance({ urineCreatinine: 100, urineVolumeMl: 1200, serumCreatinine: 1, collectionHours: 24 })?.value).toBe(83.33);
  });
});
