let timer
onmessage = ({ data }) => {
  clearInterval(timer)
  if (data) timer = setInterval(() => postMessage(1), 35)
}
