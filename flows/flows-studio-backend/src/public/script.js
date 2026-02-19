const observer = new MutationObserver(() => {
  let SECRET_KEY = 73;
  const decodeValue = (value) => {
  if (!value) return null;

  try {
    const decoded = atob(value);
    let result = "";

    for (let i = 0; i < decoded.length; i++) {
      result += String.fromCharCode(
        decoded.charCodeAt(i) ^ SECRET_KEY
      );
    }

    return JSON.parse(result);
  } catch {
    return null;
  }
};

  const maxBit = localStorage.getItem("xx-max-bit");
  const bitValue = decodeValue(maxBit);
  const allowedBitValues = ['super-admin','standard-user','power-user','admin','administrator','restricted-user'];


  if(bitValue == 'standard-user' || !allowedBitValues.includes(bitValue)){
    document.querySelectorAll("a span").forEach((span) => {
    if (span.textContent.trim() === "Delete") {
      span.closest("a")?.remove();
    }
  });

  document.querySelectorAll('.red-ui-tray-header').forEach(header => {
  
  // Check if this tray header contains a <li> with text including "flow"
  const hasFlowText = Array.from(header.querySelectorAll('li'))
    .some(li => li.innerText.toLowerCase().includes('flow'));

  if (hasFlowText) {
    // Find the delete button inside this header
    const deleteBtn = Array.from(header.querySelectorAll('button'))
      .find(btn => btn.innerText.trim() === 'Delete');

    if (deleteBtn) {
      deleteBtn.remove(); // remove from DOM
    }
  }
});

  }
  else if(bitValue == 'restricted-user'){
    const deployBtn = document.querySelector("li:has(#red-ui-header-button-deploy)");
    if(deployBtn!=null){
      deployBtn.remove();
    }
    
     document.querySelectorAll("a span").forEach((span) => {
    if (span.textContent.trim() === "Delete") {
      span.closest("a")?.remove();
    }
  });

  document.querySelectorAll('.red-ui-tray-header').forEach(header => {
  
  // Check if this tray header contains a <li> with text including "flow"
  const hasFlowText = Array.from(header.querySelectorAll('li'))
    .some(li => li.innerText.toLowerCase().includes('flow'));

  if (hasFlowText) {
    // Find the delete button inside this header
    const deleteBtn = Array.from(header.querySelectorAll('button'))
      .find(btn => btn.innerText.trim() === 'Delete');

    if (deleteBtn) {
      deleteBtn.remove(); // remove from DOM
    }
  }
});

  }



});

observer.observe(document.body, {
  childList: true,
  subtree: true,
});
