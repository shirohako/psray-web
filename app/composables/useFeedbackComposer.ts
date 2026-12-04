/**
 * The feedback form's open state, shared by the whole page. `FloatingActions`
 * hosts the one dialog (in the default layout) everywhere but the feedback
 * list, which hosts its own on this same state; anything else (the settings
 * drawer, the tool pages) opens it through here, so a page never has two
 * copies of the form, its draft and its uploads.
 *
 * ```ts
 * const feedback = useFeedbackComposer()
 * feedback.show()
 * ```
 */
export function useFeedbackComposer() {
  const open = useState('feedback:composer-open', () => false)

  return {
    open,
    show: () => { open.value = true },
  }
}
