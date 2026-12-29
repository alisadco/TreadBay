import { useState } from 'react'

export default function CopyButton({ text, label: name }) {
  const [words, setWords] = useState('Copy')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // browsers only allow the line above on https, and the admin port is plain http
      const box = document.createElement('textarea')
      box.value = text
      document.body.append(box)
      box.select()
      const copied = document.execCommand?.('copy')
      box.remove()
      if (!copied) return setWords('Select it to copy')
    }
    setWords('Copied')
  }
  return <button type="button" aria-label={name} onClick={copy}>{words}</button>
}
