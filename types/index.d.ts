declare module 'claude-code' {
  interface PluginState {
    'cc-prompt': {
      hasDraft: boolean
      isBusy: boolean
      previous: string | null
      // How far the shimmer has got while the model works
      frame: number
      // What is said beside the glyph, and which line it is
      notice: { text: string; id: number } | null
      // The rewrite in the box, and the character at its end that ctrl+z takes off
      rewrite: { text: string; tail: string } | null
    }
  }
}
