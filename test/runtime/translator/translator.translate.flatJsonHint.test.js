import { describe, it, expect, beforeEach } from 'vitest';
import Interpolator from '../../../src/Interpolator';
import LanguageUtils from '../../../src/LanguageUtils';
import PluralResolver from '../../../src/PluralResolver';
import ResourceStore from '../../../src/ResourceStore.js';
import Translator from '../../../src/Translator.js';

// The flat-JSON hint is debug-only: logger.warn() drops it unless logger.debug is set. Building it
// costs a second resolve() over the language hierarchy, so it must not run when nobody sees it.
describe('Translator flat-JSON hint', () => {
  /** @type {Translator} */
  let t;
  /** @type {import('i18next').Services} */
  let tServices;
  let warning;

  beforeEach(() => {
    const rs = new ResourceStore(
      {
        en: {
          translation: {
            section: { present: 'Present' },
            // Flat JSON: the shipped bundle uses dotted keys instead of nesting, so only the
            // keySeparator: false lookup finds this one. That is what the hint reports.
            'section.absent': 'flat',
          },
        },
      },
      { ns: ['translation'], defaultNS: 'translation', ignoreJSONStructure: false },
    );

    const lu = new LanguageUtils({ fallbackLng: 'en' });
    tServices = {
      resourceStore: rs,
      languageUtils: lu,
      pluralResolver: new PluralResolver(lu, { prepend: '_' }),
      interpolator: new Interpolator(),
    };
    warning = null;
  });

  const createTranslator = (debug) => {
    const translator = new Translator(tServices, {
      defaultNS: 'translation',
      ns: 'translation',
      interpolation: {
        interpolateResult: true,
        interpolateDefaultValue: true,
        interpolateKey: true,
      },
    });
    // Translator derives its own logger via create(); patch that instance so the
    // debug flag and the captured warn call are the ones translate() actually uses.
    translator.logger.debug = debug;
    translator.logger.warn = (...args) => {
      warning = args;
    };
    return translator;
  };

  it('does not look the key up a second time when debug is off', () => {
    t = createTranslator(false);
    t.changeLanguage('en');

    const resolve = t.resolve.bind(t);
    let lookups = 0;
    t.resolve = (...args) => {
      lookups++;
      return resolve(...args);
    };

    t.translate('section.unknown');
    expect(warning).toBe(null);
    expect(lookups).toBe(1);
  });

  it('still reports flat JSON when debug is on', () => {
    t = createTranslator(true);
    t.changeLanguage('en');

    const resolve = t.resolve.bind(t);
    let lookups = 0;
    t.resolve = (...args) => {
      lookups++;
      return resolve(...args);
    };

    t.translate('section.absent');
    expect(warning).not.toBe(null);
    expect(warning[0]).toContain('flat JSON format');
    expect(lookups).toBe(2);
  });
});
