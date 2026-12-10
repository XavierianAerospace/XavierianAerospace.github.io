import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Motion } from './motion';

describe('Preferencia de animaciones del portal', () => {
  function create(saved?: string) {
    const dataset: Record<string, string> = {};
    const storage = new Map(saved ? [['xae-motion', saved]] : []);
    TestBed.configureTestingModule({
      providers: [{
        provide: DOCUMENT,
        useValue: {
          documentElement: { dataset },
          defaultView: {
            matchMedia: () => ({ matches: true }),
            localStorage: {
              getItem: (key: string) => storage.get(key) ?? null,
              setItem: (key: string, value: string) => storage.set(key, value),
            },
          },
        },
      }],
    });
    return { motion: TestBed.inject(Motion), dataset, storage };
  }

  it('activa el movimiento al entrar por primera vez y guarda la reducción explícita', () => {
    const { motion, dataset, storage } = create();
    expect(motion.enabled).toBe(true);
    expect(dataset['motion']).toBe('full');
    motion.set('reduced');
    expect(motion.enabled).toBe(false);
    expect(storage.get('xae-motion')).toBe('reduced');
  });

  it('respeta el modo del sistema si fue escogido en la web', () => {
    const { motion, dataset } = create('system');
    expect(motion.enabled).toBe(false);
    expect(dataset['motion']).toBe('system');
  });
});
