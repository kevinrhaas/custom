class Capture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.recording = false
    this.at = 0
    this.port.onmessage = ({ data }) => {
      if (data === 'start') {
        this.at = 0
        this.recording = true
      }
      if (data === 'stop') {
        this.recording = false
        this.flush()
        this.port.postMessage('done')
      }
    }
    this.data = new Float32Array(8192)
  }
  flush() {
    if (!this.at) return
    const out = this.data.slice(0, this.at)
    this.port.postMessage(out, [out.buffer])
    this.at = 0
  }
  process([input]) {
    if (this.recording && input[0]) {
      const left = input[0],
        right = input[1] || left
      for (let i = 0; i < left.length; i++) {
        this.data[this.at++] = left[i]
        this.data[this.at++] = right[i]
        if (this.at === this.data.length) this.flush()
      }
    }
    return true
  }
}
registerProcessor('fm1-capture', Capture)
