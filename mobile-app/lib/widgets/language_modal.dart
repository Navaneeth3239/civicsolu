import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/i18n_provider.dart';
import '../theme/glass_theme.dart';
import 'glass_button.dart';
import 'glass_card.dart';

Future<void> showLanguagePickerDialog(BuildContext context) {
  return showDialog<void>(
    context: context,
    barrierColor: const Color(0xB8060C05),
    builder: (dialogCtx) {
      return Consumer<I18nProvider>(
        builder: (context, i18n, _) {
          return Dialog(
            backgroundColor: Colors.transparent,
            insetPadding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 380),
              child: GlassCard(
                backgroundColor: const Color(0xEB12200E),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(
                          Icons.language_rounded,
                          color: GlassColors.leaf,
                          size: 20,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          i18n.t('chooseLanguageTitle'),
                          style: const TextStyle(
                            color: GlassColors.ink,
                            fontSize: 18,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      i18n.t('chooseLanguageDesc'),
                      style: const TextStyle(
                        color: GlassColors.ink2,
                        fontSize: 13,
                      ),
                    ),
                    const SizedBox(height: 14),
                    ...i18n.languages.map((lang) {
                      final selected = i18n.language == lang.code;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: () {
                            i18n.setLanguage(lang.code);
                            Navigator.of(dialogCtx).pop();
                          },
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 12,
                            ),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(16),
                              color: selected
                                  ? const Color(0x29FFE27A)
                                  : const Color(0x14FFFFFF),
                              border: Border.all(
                                color: selected
                                    ? GlassColors.sun
                                    : GlassColors.edgeSoft,
                              ),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        lang.nativeLabel,
                                        style: TextStyle(
                                          color: selected
                                              ? GlassColors.sun
                                              : GlassColors.ink,
                                          fontSize: 15,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      Text(
                                        lang.label,
                                        style: const TextStyle(
                                          color: GlassColors.inkMuted,
                                          fontSize: 12,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                if (selected)
                                  const Icon(
                                    Icons.check_rounded,
                                    color: GlassColors.sun,
                                    size: 18,
                                  ),
                              ],
                            ),
                          ),
                        ),
                      );
                    }),
                    const SizedBox(height: 8),
                    GlassButton(
                      label: i18n.t('close'),
                      onPressed: () => Navigator.of(dialogCtx).pop(),
                      variant: GlassButtonVariant.glass,
                      compact: true,
                      expand: true,
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      );
    },
  );
}
