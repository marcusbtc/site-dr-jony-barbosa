(function () {
	var toggle = document.querySelector('.nav-toggle');
	var nav = document.querySelector('.primary-nav');
	var dropdowns = Array.prototype.slice.call(document.querySelectorAll('.menu-dropdown'));
	var modal = document.querySelector('[data-video-modal]');
	var openVideo = document.querySelector('[data-video-open]');
	var closeVideoButtons = Array.prototype.slice.call(document.querySelectorAll('[data-video-close]'));

	function closeDropdowns(except) {
		dropdowns.forEach(function (dropdown) {
			if (dropdown !== except) {
				dropdown.classList.remove('is-open');
				var button = dropdown.querySelector('.menu-dropdown__button');
				if (button) {
					button.setAttribute('aria-expanded', 'false');
				}
			}
		});
	}

	if (toggle && nav) {
		toggle.addEventListener('click', function () {
			var isOpen = nav.classList.toggle('is-open');
			toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
		});
	}

	dropdowns.forEach(function (dropdown) {
		var button = dropdown.querySelector('.menu-dropdown__button');
		if (!button) {
			return;
		}

		button.addEventListener('click', function (event) {
			event.stopPropagation();
			var isOpen = !dropdown.classList.contains('is-open');
			closeDropdowns(dropdown);
			dropdown.classList.toggle('is-open', isOpen);
			button.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
		});
	});

	document.addEventListener('click', function (event) {
		if (!event.target.closest('.menu-dropdown')) {
			closeDropdowns();
		}
	});

	document.addEventListener('keydown', function (event) {
		if (event.key === 'Escape') {
			closeDropdowns();
			if (modal && !modal.hidden) {
				modal.hidden = true;
				document.body.style.overflow = '';
			}
		}
	});

	Array.prototype.slice.call(document.querySelectorAll('[data-carousel]')).forEach(function (carousel) {
		var track = carousel.querySelector('[data-carousel-track]');
		var prev = carousel.querySelector('[data-carousel-prev]');
		var next = carousel.querySelector('[data-carousel-next]');

		if (!track || !prev || !next) {
			return;
		}

		function scrollByCard(direction) {
			var card = track.querySelector('.procedure-card');
			var distance = card ? card.getBoundingClientRect().width + 22 : 360;
			track.scrollBy({ left: direction * distance, behavior: 'smooth' });
		}

		prev.addEventListener('click', function () {
			scrollByCard(-1);
		});

		next.addEventListener('click', function () {
			scrollByCard(1);
		});
	});

	if (modal && openVideo) {
		openVideo.addEventListener('click', function () {
			modal.hidden = false;
			document.body.style.overflow = 'hidden';
			var closeButton = modal.querySelector('[data-video-close]');
			if (closeButton) {
				closeButton.focus();
			}
		});

		closeVideoButtons.forEach(function (button) {
			button.addEventListener('click', function () {
				modal.hidden = true;
				document.body.style.overflow = '';
				openVideo.focus();
			});
		});
	}

	Array.prototype.slice.call(document.querySelectorAll('.medical-faq-item button[aria-controls], .sl-faq-item button[aria-controls]')).forEach(function (button) {
		button.addEventListener('click', function () {
			var answer = document.getElementById(button.getAttribute('aria-controls'));
			if (!answer) {
				return;
			}
			var expanded = button.getAttribute('aria-expanded') === 'true';
			button.setAttribute('aria-expanded', expanded ? 'false' : 'true');
			answer.hidden = expanded;
		});
	});

}());
