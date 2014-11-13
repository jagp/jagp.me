// Creates a <span> for the first letter of each word in a "first-letter-bold" div, for styling purposes

window.onload = function(){
	var elements = document.getElementsByClassName("first-letter-bold");
	for (var i=0; i<elements.length; i++){
		elements[i].innerHTML = elements[i].innerHTML.replace(/\b([a-z])([a-z]+)?\b/gim, "<span class='first-letter'>$1</span>$2");
	}
    $(".intro").height( $(window).height());
};