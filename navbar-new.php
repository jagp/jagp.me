
    <nav class="navbar navbar-inversed navbar-fixed-bottom" role="navigation">
    	<div class="navbar-header">
        	<button type="button" class="navbar-toggle" data-toggle="collapse" data-target="#bs-example-navbar-collapse-1">
            	<span class="sr-only">Toggle navigation</span>
                <span class="current-page">Contact</span> <span class="glyphicon glyphicon-plus-sign">  </span>
			</button>
            <a class="navbar-brand" href="#"></a>
		</div>
		<div class="collapse navbar-collapse" id="bs-example-navbar-collapse-1">
			<ul class="nav navbar-nav navbar-right">

				<li <?php if (stripos($_SERVER['REQUEST_URI'],'main.html') !== false) {echo 'class="active"';} ?> ><a href="main.html">Home</a></li>
				<li <?php if (stripos($_SERVER['REQUEST_URI'],'contact.html') !== false) {echo 'class="active"';} ?> ><a href="contact.html">Contact</a></li>
				<li <?php if (stripos($_SERVER['REQUEST_URI'],'hire-me.html') !== false) {echo 'class="active"';} ?> ><a href="hire-me.html">Hire Me</a></li>
				<li <?php if (stripos($_SERVER['REQUEST_URI'],'development.html') !== false) {echo 'class="active"';} ?> ><a href="development.html">Development</a></li>

			</ul><!-- Navbar Links -->
		</div> <!-- Navbar-collapse -->
	</nav><!-- Navbar -->
