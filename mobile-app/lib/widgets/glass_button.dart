import 'package:flutter/material.dart';
import '../theme/glass_theme.dart';

enum GlassButtonVariant { sun, leaf, glass, danger }

class GlassButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final GlassButtonVariant variant;
  final IconData? icon;
  final bool loading;
  final bool compact;
  final bool expand;

  const GlassButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = GlassButtonVariant.sun,
    this.icon,
    this.loading = false,
    this.compact = false,
    this.expand = false,
  });

  @override
  Widget build(BuildContext context) {
    final bool isDisabled = onPressed == null || loading;
    final Color bg;
    final Color fg;
    final Color? borderColor;

    switch (variant) {
      case GlassButtonVariant.sun:
        bg = GlassColors.sun;
        fg = GlassColors.sunInk;
        borderColor = null;
        break;
      case GlassButtonVariant.leaf:
        bg = GlassColors.leaf;
        fg = GlassColors.leafInk;
        borderColor = null;
        break;
      case GlassButtonVariant.danger:
        bg = GlassColors.coralBg;
        fg = GlassColors.coral;
        borderColor = GlassColors.coralEdge;
        break;
      case GlassButtonVariant.glass:
        bg = GlassColors.glassHi;
        fg = GlassColors.ink;
        borderColor = GlassColors.edge;
        break;
    }

    final child = Opacity(
      opacity: isDisabled ? 0.52 : 1,
      child: Material(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        child: InkWell(
          onTap: isDisabled ? null : onPressed,
          borderRadius: BorderRadius.circular(999),
          child: Container(
            padding: EdgeInsets.symmetric(
              horizontal: compact ? 14 : 18,
              vertical: compact ? 8 : 13,
            ),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(999),
              border: borderColor != null ? Border.all(color: borderColor) : null,
            ),
            child: Row(
              mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (loading)
                  SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: fg,
                    ),
                  )
                else if (icon != null)
                  Icon(icon, size: compact ? 15 : 18, color: fg),
                if (loading || icon != null) const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    label,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: fg,
                      fontSize: compact ? 13 : 15,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    if (expand) {
      return SizedBox(width: double.infinity, child: child);
    }
    return child;
  }
}
