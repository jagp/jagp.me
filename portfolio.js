$(document).ready( function() {	

	var elementsToSpan= document.getElementsByClassName("first-letter-bold"),
	    navbarHeight = $(".navbar").height(),
        introHeight = $(".intro").outerHeight(),
        revealNavbarDistance = introHeight - ( 1.1 * navbarHeight),
        header = $("header"),
        scrollToNavs = ["#contact", "#work", "#about", "#"],
        scrollingOptions = {
    		padding: navbarHeight, 
    		scrollSpeed:1500, 
    		easing:"easeInOutCubic"
        };
	
    // Creates a <span> for the first letter of each word in a "first-letter-bold" div, for styling purposes
    for (var i=0; i<elementsToSpan.length; i++){
        elementsToSpan[i].innerHTML = elementsToSpan[i].innerHTML.replace(/\b([a-z])([a-z]+)?\b/gim, "<span class='first-letter'>$1</span>$2");
    }

    //Adds animatescroll listeners to in-page navigation links
	$("a[href=" + scrollToNavs[0] + "]").on('click', function(e) {
		$('#contact').animatescroll(scrollingOptions);
		e.preventDefault();
	});
	$("a[href=" + scrollToNavs[1] + "]").on('click', function(e) {
		$('#work').animatescroll(scrollingOptions);
		e.preventDefault();
	});
	$("a[href=" + scrollToNavs[2] + "]").on('click', function(e) {
		$('#about').animatescroll(scrollingOptions);
		e.preventDefault();
	});
	$("a[href=" + scrollToNavs[3] + "]").on('click', function(e) {
		$('.intro').animatescroll(scrollingOptions);
		e.preventDefault();
	});

    // Hiding/showing the navbar. It slides in when EITHER:
    //   - the intro is (nearly) scrolled away: the blue bar's top is within ~1 navbar of the viewport top, or
    //   - the visitor has been scrolling for REVEAL_AFTER_MS, wherever they are, so a slow scroll
    //     through the tall intro doesn't leave the page without a navbar for ages.
    // Once revealed by the timer it stays until the visitor is back at the very top.
    var REVEAL_AFTER_MS = 500,
        revealTimer = null,
        revealedByTimer = false;

    function scrollTop() { return window.pageYOffset || document.documentElement.scrollTop; }

    // The intro's height changes once the Typekit fonts arrive and on resize, so re-measure then
    // (it was measured once at document.ready, before the webfonts had loaded).
    function measure() {
        revealNavbarDistance = $(".intro").outerHeight() - (1.1 * navbarHeight);
    }
    $(window).on("load resize", measure);

    function updateNavbar() {
        var y = scrollTop();
        if (y <= 0) { revealedByTimer = false; }
        header.toggleClass("shower", y > revealNavbarDistance || revealedByTimer);
    }

	window.addEventListener('scroll', function(){
        if (!revealTimer && !revealedByTimer && scrollTop() > 0) {   // first scroll of a gesture starts the clock
            revealTimer = setTimeout(function() {
                revealTimer = null;
                if (scrollTop() > 0) { revealedByTimer = true; updateNavbar(); }
            }, REVEAL_AFTER_MS);
        }
        updateNavbar();
    });
    
});

/* DOES NOT WORK, defines functions within a loop. Refactor to a function-builder in the future
	var scrollToNavs = ["#contact", "#work", "#about"];
	for (var i=0; i<scrollToNavs; i++) {
		$("a[href=" + scrollToNavs[i] + "]").on('click', function() {
			$('#contact').animatescroll({padding:57});
		});
	}
	$("a[href=" + scrollToNavs[0] + "]").on('click', function() {
		$('#contact').animatescroll({padding:57});
	});
	$("a[href=" + scrollToNavs[1] + "]").on('click', function() {
		$('#work').animatescroll({padding:57});
	});
	$("a[href=" + scrollToNavs[2] + "]").on('click', function() {
		$('#about').animatescroll({padding:57});
	});
*/