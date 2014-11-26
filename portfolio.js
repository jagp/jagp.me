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

    //Adds a listener for scroll position related to hiding/showing navbar 
	window.addEventListener('scroll', function(){
	    var distanceY = window.pageYOffset || document.documentElement.scrollTop;
	    if (distanceY > revealNavbarDistance) {
			if (!header.hasClass("shower")) { header.addClass("shower"); }
		} else {
            if (header.hasClass("shower")) { header.removeClass("shower"); }
        }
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