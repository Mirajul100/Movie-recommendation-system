const hamburgerBtn = document.getElementById("hamburger-btn");
const navLinks = document.querySelector(".nav-links");

hamburgerBtn.addEventListener("click", () => {
  navLinks.classList.toggle("active");

  const icon = hamburgerBtn.querySelector("i");

  if (navLinks.classList.contains("active")) {
    icon.classList.remove("fa-bars");
    icon.classList.add("fa-xmark");
    hamburgerBtn.setAttribute("aria-label", "Close menu");
  } else {
    icon.classList.remove("fa-xmark");
    icon.classList.add("fa-bars");
    hamburgerBtn.setAttribute("aria-label", "Open menu");
  }
});

document.querySelectorAll(".nav-links a").forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("active");

    const icon = hamburgerBtn.querySelector("i");
    icon.classList.remove("fa-xmark");
    icon.classList.add("fa-bars");

    hamburgerBtn.setAttribute("aria-label", "Open menu");
  });
});