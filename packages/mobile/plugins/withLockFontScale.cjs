/**
 * Expo config plugin — force Android system fontScale to 1.0 so OS display
 * size / font size settings cannot enlarge React Native text.
 *
 * iOS is covered in JS via allowFontScaling={false} (see lockFontScale.ts).
 */
const {
  createRunOncePlugin,
  withMainActivity,
  withMainApplication,
} = require('@expo/config-plugins');

const MARKER = 'AstroLockFontScale';

function ensureImport(src, statement) {
  if (src.includes(statement)) return src;
  // Insert after package line.
  return src.replace(/(package\s+[\w.]+;\s*)/, `$1\n${statement}\n`);
}

function withAndroidFontScaleLock(config) {
  config = withMainApplication(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARKER)) {
      return cfg;
    }

    const isKotlin = cfg.modResults.language === 'kt';
    if (isKotlin) {
      src = ensureImport(src, 'import android.content.res.Configuration');
      src = ensureImport(src, 'import android.util.DisplayMetrics');

      if (!src.includes('fun adjustFontScale')) {
        src = src.replace(
          /class\s+MainApplication[\s\S]*?\{/,
          (block) => `${block}
  // ${MARKER}
  private fun adjustFontScale(configuration: Configuration) {
    if (configuration.fontScale == 1f) return
    configuration.fontScale = 1f
    val metrics: DisplayMetrics = resources.displayMetrics
    metrics.scaledDensity = configuration.fontScale * metrics.density
    @Suppress("DEPRECATION")
    resources.updateConfiguration(configuration, metrics)
  }
`,
        );
      }

      if (src.includes('override fun onCreate()')) {
        src = src.replace(
          /override fun onCreate\(\)\s*\{/,
          `override fun onCreate() {
    // ${MARKER}
    adjustFontScale(resources.configuration)`,
        );
      }
    } else {
      src = ensureImport(src, 'import android.content.res.Configuration;');
      src = ensureImport(src, 'import android.util.DisplayMetrics;');

      if (!src.includes('void adjustFontScale')) {
        src = src.replace(
          /public class MainApplication[\s\S]*?\{/,
          (block) => `${block}
  // ${MARKER}
  private void adjustFontScale(Configuration configuration) {
    if (configuration.fontScale == 1f) return;
    configuration.fontScale = 1f;
    DisplayMetrics metrics = getResources().getDisplayMetrics();
    metrics.scaledDensity = configuration.fontScale * metrics.density;
    getResources().updateConfiguration(configuration, metrics);
  }
`,
        );
      }

      if (src.includes('public void onCreate()')) {
        src = src.replace(
          /public void onCreate\(\)\s*\{/,
          `public void onCreate() {
    // ${MARKER}
    adjustFontScale(getResources().getConfiguration());`,
        );
      }
    }

    cfg.modResults.contents = src;
    return cfg;
  });

  config = withMainActivity(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(`${MARKER}Activity`)) {
      return cfg;
    }

    const isKotlin = cfg.modResults.language === 'kt';
    if (isKotlin) {
      src = ensureImport(src, 'import android.content.Context');
      src = ensureImport(src, 'import android.content.res.Configuration');

      if (!src.includes('attachBaseContext')) {
        src = src.replace(
          /class\s+MainActivity[\s\S]*?\{/,
          (block) => `${block}
  // ${MARKER}Activity — keep fontScale=1 across configuration changes
  override fun attachBaseContext(newBase: Context) {
    val config = Configuration(newBase.resources.configuration)
    config.fontScale = 1f
    super.attachBaseContext(newBase.createConfigurationContext(config))
  }
`,
        );
      }
    } else {
      src = ensureImport(src, 'import android.content.Context;');
      src = ensureImport(src, 'import android.content.res.Configuration;');

      if (!src.includes('attachBaseContext')) {
        src = src.replace(
          /public class MainActivity[\s\S]*?\{/,
          (block) => `${block}
  // ${MARKER}Activity
  @Override
  protected void attachBaseContext(Context newBase) {
    Configuration config = new Configuration(newBase.getResources().getConfiguration());
    config.fontScale = 1f;
    super.attachBaseContext(newBase.createConfigurationContext(config));
  }
`,
        );
      }
    }

    cfg.modResults.contents = src;
    return cfg;
  });

  return config;
}

module.exports = createRunOncePlugin(
  withAndroidFontScaleLock,
  'with-lock-font-scale',
  '1.0.0',
);
