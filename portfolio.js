

$(document).ready( function() {	

	// Creates a <span> for the first letter of each word in a "first-letter-bold" div, for styling purposes
	var elements = document.getElementsByClassName("first-letter-bold");
	for (var i=0; i<elements.length; i++){
		elements[i].innerHTML = elements[i].innerHTML.replace(/\b([a-z])([a-z]+)?\b/gim, "<span class='first-letter'>$1</span>$2");
	}

	var scrollToNavs = ["#contact", "#work", "#about", "#"];
	var scrollAdjust = 49; //$('.navbar').height();
	//console.log("scrollAdjust = " + scrollAdjust);
	var scrollingOptions = {
		padding:scrollAdjust, 
		scrollSpeed:1500, 
		easing:"easeInOutCubic"
	};
	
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

	window.addEventListener('scroll', function(){
	    var distanceY = window.pageYOffset || document.documentElement.scrollTop,
	        shrinkOn = ($(".intro").outerHeight() - scrollAdjust);
	    if ((distanceY >= shrinkOn - scrollAdjust*2) && (distanceY < shrinkOn)) {
			$("header").removeClass("secret");
			$("header").addClass("hider");
		}
	    else if (distanceY >= shrinkOn) {
	    	$("header").removeClass("hider");
	    	$("header").removeClass("secret");
	    }
    });
    
});

/* from tinyastro's profile site

      	    function init() {
      	        window.addEventListener('scroll', function(e){
      	            var distanceY = window.pageYOffset || document.documentElement.scrollTop,
      	                shrinkOn = 500,
      	                header = document.querySelector("header");
      	            if (distanceY > shrinkOn) {
      	                classie.add(header,"smaller");
      	            } else {
      	                if (classie.has(header,"smaller")) {
      	                    classie.remove(header,"smaller");
      	                }
      	            }
      	        });
      	    }
      	    window.onload = init();

*/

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